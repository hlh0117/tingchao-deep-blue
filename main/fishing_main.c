#include "bsp_display.h"
#include "bsp_i2c.h"
#include "bsp_battery.h"
#include "bsp_button.h"
#include "bsp_qmi8658a.h"
#include "fishing_ble.h"
#include "fishing_motion.h"
#include "fishing_text.h"
#include "lvgl.h"
#include "nvs_flash.h"
#include "esp_log.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>

LV_FONT_DECLARE(fishing_font_16);
LV_FONT_DECLARE(fishing_font_22);
static portMUX_TYPE input_guard = portMUX_INITIALIZER_UNLOCKED;
static uint8_t buttons;
static bool recalibrate;
static bool reel_role;
static lv_obj_t *state_label, *connection_label, *role_label, *help_label, *speed_label, *battery_label;
static lv_obj_t *motion_bar;

static void on_key(bsp_btn_t key, bsp_btn_ev_t event, void *arg) {
    (void)arg;
    taskENTER_CRITICAL(&input_guard);
    if (event == BSP_BTN_PRESS) {
        buttons |= (uint8_t)(1U << key);
        if (key == BSP_BTN_UP) reel_role = false;
        if (key == BSP_BTN_DOWN) reel_role = true;
    }
    if (event == BSP_BTN_RELEASE) buttons &= (uint8_t)~(1U << key);
    if (key == BSP_BTN_OK && event == BSP_BTN_LONG) recalibrate = true;
    taskEXIT_CRITICAL(&input_guard);
}
static lv_obj_t *label(lv_obj_t *parent, const char *text, int x, int y, uint32_t color, const lv_font_t *font) {
    lv_obj_t *obj = lv_label_create(parent);
    lv_obj_set_style_text_font(obj, font, 0); lv_obj_set_style_text_color(obj, lv_color_hex(color), 0);
    lv_obj_set_pos(obj, x, y); lv_label_set_text(obj, text); return obj;
}
static void build_screen(void) {
    lv_obj_t *screen = lv_obj_create(NULL);
    lv_obj_set_style_bg_color(screen, lv_color_hex(0x173D43), 0);
    lv_obj_set_style_text_font(screen, &fishing_font_16, 0);
    lv_obj_remove_flag(screen, LV_OBJ_FLAG_SCROLLABLE);
    label(screen, "LAKESIDE", 18, 14, 0xDCCE98, &lv_font_montserrat_14);
    battery_label = label(screen, "--%", 178, 14, 0xCEDCCA, &lv_font_montserrat_14);
    label(screen, TEXT_TITLE, 18, 48, 0xF2EDD4, &fishing_font_22);
    label(screen, TEXT_SUBTITLE, 18, 79, 0xB5CBBE, &fishing_font_16);
    lv_obj_t *panel = lv_obj_create(screen);
    lv_obj_set_pos(panel, 14, 111); lv_obj_set_size(panel, 212, 95);
    lv_obj_set_style_bg_color(panel, lv_color_hex(0x244C50), 0);
    lv_obj_set_style_border_color(panel, lv_color_hex(0x57756C), 0);
    lv_obj_set_style_border_width(panel, 1, 0); lv_obj_set_style_radius(panel, 9, 0);
    lv_obj_set_style_pad_all(panel, 10, 0); lv_obj_remove_flag(panel, LV_OBJ_FLAG_SCROLLABLE);
    role_label = label(panel, TEXT_ROD, 0, 0, 0xE6D8A6, &fishing_font_22);
    state_label = label(panel, TEXT_HOLD_STILL, 0, 31, 0xD3DFCE, &fishing_font_16);
    connection_label = label(panel, TEXT_WAIT_LINK, 0, 54, 0xACCABC, &fishing_font_16);
    speed_label = label(screen, "0 deg/s", 18, 216, 0xD8D3AA, &lv_font_montserrat_14);
    motion_bar = lv_bar_create(screen); lv_obj_set_pos(motion_bar, 18, 239); lv_obj_set_size(motion_bar, 204, 4);
    lv_obj_set_style_bg_color(motion_bar, lv_color_hex(0x41645F), LV_PART_MAIN);
    lv_obj_set_style_bg_color(motion_bar, lv_color_hex(0xD8C68E), LV_PART_INDICATOR);
    help_label = label(screen, TEXT_ROD_HINT, 18, 253, 0xBDD2C4, &fishing_font_16);
    lv_obj_set_width(help_label, 208); lv_obj_set_style_text_line_space(help_label, 5, 0);
    lv_screen_load(screen);
}
void app_main(void) {
    // Never erase NVS automatically: existing pairing and product data may matter.
    esp_err_t nvs = nvs_flash_init();
    if (nvs != ESP_OK) ESP_LOGE("lake", "NVS unavailable: %s (no automatic erase)", esp_err_to_name(nvs));
    ESP_ERROR_CHECK(bsp_i2c_init());
    esp_err_t imu = bsp_qmi8658a_init();
    if (imu != ESP_OK) ESP_LOGE("lake", "QMI8658A init: %s", esp_err_to_name(imu));
    esp_err_t battery_status = bsp_battery_init();
    ESP_ERROR_CHECK(bsp_display_init());
    if (!bsp_lvgl_init()) { ESP_LOGE("lake", "LVGL initialization failed"); return; }
    if (bsp_lvgl_lock(1000)) { build_screen(); bsp_lvgl_unlock(); }
    else { ESP_LOGE("lake", "LVGL lock failed"); return; }
    bsp_display_backlight(70);
    ESP_ERROR_CHECK(bsp_button_init(on_key, NULL));
    esp_err_t ble = nvs == ESP_OK ? fishing_ble_start() : nvs;
    ESP_LOGI("lake", "Lakeside firmware 0.1.2, %s; UP rod / DOWN reel; hold OK to recalibrate only while disconnected", fishing_ble_name());
    fishing_bias_t bias; fishing_bias_reset(&bias);
    uint16_t seq = 0; unsigned ticks = 0; int soc = -1;
    TickType_t wake = xTaskGetTickCount();
    for (;;) {
        taskENTER_CRITICAL(&input_guard);
        uint8_t mask = buttons; bool reset = recalibrate; bool role = reel_role; recalibrate = false;
        taskEXIT_CRITICAL(&input_guard);
        if (reset) fishing_bias_request_reset(&bias, fishing_ble_connected());
        bsp_qmi8658a_sample_t sample = {0};
        esp_err_t read = imu == ESP_OK ? bsp_qmi8658a_read(&sample) : imu;
        bool valid = read == ESP_OK;
        if (valid) fishing_bias_update(&bias, sample.accel, sample.gyro);
        if (ticks % 50 == 0 && battery_status == ESP_OK) soc = bsp_battery_soc();
        uint8_t frame[20];
        fishing_encode(frame, seq++, (uint16_t)(esp_timer_get_time() / 1000), mask,
            soc >= 0 && soc <= 100 ? (uint8_t)soc : 255, valid, &bias, sample.accel, sample.gyro);
        // A duplicate/torn sample is a transient miss, not a sensor fault.
        // Skip it so the PC's bounded stale-data timeout handles actual stalls.
        if (ble == ESP_OK && read != ESP_ERR_NOT_FINISHED) fishing_ble_send(frame);
        if (ticks++ % 5 == 0 && bsp_lvgl_lock(10)) {
            lv_label_set_text(role_label, role ? TEXT_REEL : TEXT_ROD);
            lv_label_set_text(state_label, imu != ESP_OK || (read != ESP_OK && read != ESP_ERR_NOT_FINISHED) ? TEXT_SENSOR_ERROR : bias.ready ? TEXT_READY : TEXT_HOLD_STILL);
            lv_label_set_text(connection_label, ble != ESP_OK ? TEXT_BLE_ERROR : fishing_ble_connected() ? TEXT_LINKED : fishing_ble_name());
            lv_label_set_text(help_label, fishing_ble_connected() ? TEXT_HINT : role ? TEXT_REEL_HINT : TEXT_ROD_HINT);
            if (soc >= 0) lv_label_set_text_fmt(battery_label, "%d%%", soc); else lv_label_set_text(battery_label, "--%");
            int speed = 0;
            for (int i = 0; i < 3; ++i) {
                int rate = abs((int)sample.gyro[i] - (bias.ready ? bias.bias[i] : 0)) / 16;
                if (rate > speed) speed = rate;
            }
            lv_label_set_text_fmt(speed_label, "%d deg/s", valid ? speed : 0);
            lv_bar_set_value(motion_bar, valid ? (speed > 720 ? 100 : speed * 100 / 720) : 0, LV_ANIM_OFF);
            bsp_lvgl_unlock();
        }
        vTaskDelayUntil(&wake, pdMS_TO_TICKS(20));
    }
}
