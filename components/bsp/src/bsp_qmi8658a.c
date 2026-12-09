#include "bsp_qmi8658a.h"
#include "bsp_i2c.h"
#include "bsp_pins.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include <stdbool.h>
#include <string.h>

static i2c_master_dev_handle_t sensor;
static uint32_t last_stamp;
static bool have_stamp;
static esp_err_t read_regs(uint8_t reg, uint8_t *data, size_t len) {
    return i2c_master_transmit_receive(sensor, &reg, 1, data, len, 30);
}
static esp_err_t write_reg(uint8_t reg, uint8_t value) {
    uint8_t bytes[] = {reg, value};
    return i2c_master_transmit(sensor, bytes, sizeof(bytes), 30);
}
static esp_err_t timestamp(uint32_t *stamp) {
    uint8_t b[3];
    esp_err_t err = read_regs(0x30, b, sizeof(b));
    if (err == ESP_OK) *stamp = b[0] | ((uint32_t)b[1] << 8) | ((uint32_t)b[2] << 16);
    return err;
}
esp_err_t bsp_qmi8658a_init(void) {
    if (sensor) return ESP_OK;
    esp_err_t err = bsp_i2c_init();
    if (err != ESP_OK) return err;
    vTaskDelay(pdMS_TO_TICKS(20));
    const uint8_t candidates[] = {BSP_I2C_QMI8658A_ADDR_HIGH, BSP_I2C_QMI8658A_ADDR_LOW};
    for (size_t i = 0; i < sizeof(candidates); ++i) {
        if (i2c_master_probe(bsp_i2c_bus(), candidates[i], 30) != ESP_OK) continue;
        i2c_device_config_t config = {.dev_addr_length = I2C_ADDR_BIT_LEN_7,
            .device_address = candidates[i], .scl_speed_hz = 400000};
        err = i2c_master_bus_add_device(bsp_i2c_bus(), &config, &sensor);
        if (err != ESP_OK) return err;
        uint8_t id = 0;
        err = read_regs(0x00, &id, 1);
        if (err == ESP_OK && id == 0x05) break;
        i2c_master_bus_rm_device(sensor); sensor = NULL;
    }
    if (!sensor) return ESP_ERR_NOT_FOUND;
    /* QMI8658A Rev B, sections 5.3, 5.11: non-sync mode, little endian,
     * auto-increment, +/-8g, +/-2048dps, 112.1Hz six-axis ODR.
     * The data-stamp sandwich below rejects a sample spanning an update.
     * No interrupt GPIO or second bus is configured. */
    const uint8_t settings[][2] = {
        {0x08, 0x00}, {0x02, 0x40}, {0x03, 0x26},
        {0x04, 0x76}, {0x06, 0x00}, {0x08, 0x03}
    };
    for (size_t i = 0; i < sizeof(settings) / sizeof(settings[0]); ++i) {
        err = write_reg(settings[i][0], settings[i][1]);
        if (err != ESP_OK) goto fail;
        uint8_t check = 0;
        err = read_regs(settings[i][0], &check, 1);
        if (err != ESP_OK || check != settings[i][1]) { err = ESP_ERR_INVALID_RESPONSE; goto fail; }
    }
    vTaskDelay(pdMS_TO_TICKS(220));
    have_stamp = false;
    return ESP_OK;
fail:
    i2c_master_bus_rm_device(sensor); sensor = NULL;
    return err;
}
esp_err_t bsp_qmi8658a_read(bsp_qmi8658a_sample_t *sample) {
    if (!sample) return ESP_ERR_INVALID_ARG;
    if (!sensor) return ESP_ERR_INVALID_STATE;
    for (int attempt = 0; attempt < 3; ++attempt) {
        uint32_t before, after; uint8_t bytes[12];
        esp_err_t err = timestamp(&before);
        if (err != ESP_OK) return err;
        if (have_stamp && before == last_stamp) return ESP_ERR_NOT_FINISHED;
        err = read_regs(0x35, bytes, sizeof(bytes));
        if (err != ESP_OK) return err;
        err = timestamp(&after);
        if (err != ESP_OK) return err;
        if (before != after) continue;
        bsp_qmi8658a_sample_t result;
        for (int i = 0; i < 3; ++i) {
            result.accel[i] = (int16_t)((uint16_t)bytes[i * 2] | (uint16_t)bytes[i * 2 + 1] << 8);
            result.gyro[i] = (int16_t)((uint16_t)bytes[i * 2 + 6] | (uint16_t)bytes[i * 2 + 7] << 8);
            if (result.gyro[i] == INT16_MIN) return ESP_ERR_INVALID_RESPONSE;
        }
        *sample = result; last_stamp = after; have_stamp = true; return ESP_OK;
    }
    return ESP_ERR_NOT_FINISHED;
}
