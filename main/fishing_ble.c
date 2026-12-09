#include "fishing_ble.h"
#include "esp_log.h"
#include "esp_mac.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "host/ble_hs.h"
#include "host/ble_uuid.h"
#include "host/util/util.h"
#include "nimble/nimble_port.h"
#include "services/gap/ble_svc_gap.h"
#include "services/gatt/ble_svc_gatt.h"
#include "os/os_mbuf.h"
#include <stdio.h>
#include <string.h>

// Canonical UUID f0100001-6c75-4c6f-746f-795469646531 (NimBLE little endian).
static const ble_uuid128_t service_uuid = BLE_UUID128_INIT(0x31,0x65,0x64,0x69,0x54,0x79,0x6f,0x74,0x6f,0x4c,0x75,0x6c,0x01,0x00,0x10,0xf0);
static const ble_uuid128_t motion_uuid = BLE_UUID128_INIT(0x31,0x65,0x64,0x69,0x54,0x79,0x6f,0x74,0x6f,0x4c,0x75,0x6c,0x02,0x00,0x10,0xf0);
static uint16_t value_handle;
static uint16_t connection = BLE_HS_CONN_HANDLE_NONE;
static bool subscribed;
static uint8_t own_type;
static char name[24];
static portMUX_TYPE guard = portMUX_INITIALIZER_UNLOCKED;

static int access_cb(uint16_t conn, uint16_t attr, struct ble_gatt_access_ctxt *ctx, void *arg) {
    (void)conn; (void)attr; (void)ctx; (void)arg;
    return BLE_ATT_ERR_READ_NOT_PERMITTED;
}
static const struct ble_gatt_chr_def characteristics[] = {
    {.uuid = &motion_uuid.u, .access_cb = access_cb, .flags = BLE_GATT_CHR_F_NOTIFY, .val_handle = &value_handle}, {0}
};
static const struct ble_gatt_svc_def services[] = {
    {.type = BLE_GATT_SVC_TYPE_PRIMARY, .uuid = &service_uuid.u, .characteristics = characteristics}, {0}
};
static int gap_event(struct ble_gap_event *event, void *arg);
static void advertise(void) {
    struct ble_hs_adv_fields fields = {0};
    fields.flags = BLE_HS_ADV_F_DISC_GEN | BLE_HS_ADV_F_BREDR_UNSUP;
    fields.name = (uint8_t *)name; fields.name_len = strlen(name); fields.name_is_complete = 1;
    int rc = ble_gap_adv_set_fields(&fields);
    if (!rc) {
        struct ble_gap_adv_params params = {0};
        params.conn_mode = BLE_GAP_CONN_MODE_UND; params.disc_mode = BLE_GAP_DISC_MODE_GEN;
        rc = ble_gap_adv_start(own_type, NULL, BLE_HS_FOREVER, &params, gap_event, NULL);
    }
    if (rc) ESP_LOGE("fishing_ble", "Advertising failed: %d", rc);
}
static int gap_event(struct ble_gap_event *event, void *arg) {
    (void)arg;
    switch (event->type) {
    case BLE_GAP_EVENT_CONNECT:
        if (event->connect.status == 0) {
            taskENTER_CRITICAL(&guard);
            connection = event->connect.conn_handle; subscribed = false;
            taskEXIT_CRITICAL(&guard);
        } else advertise();
        break;
    case BLE_GAP_EVENT_DISCONNECT:
        taskENTER_CRITICAL(&guard); connection = BLE_HS_CONN_HANDLE_NONE; subscribed = false; taskEXIT_CRITICAL(&guard);
        advertise(); break;
    case BLE_GAP_EVENT_SUBSCRIBE:
        if (event->subscribe.attr_handle == value_handle) {
            taskENTER_CRITICAL(&guard); subscribed = event->subscribe.cur_notify; taskEXIT_CRITICAL(&guard);
        }
        break;
    case BLE_GAP_EVENT_ADV_COMPLETE: advertise(); break;
    default: break;
    }
    return 0;
}
static void synced(void) {
    int rc = ble_hs_util_ensure_addr(0);
    if (!rc) rc = ble_hs_id_infer_auto(0, &own_type);
    if (!rc) advertise(); else ESP_LOGE("fishing_ble", "Sync failed: %d", rc);
}
static void reset_cb(int reason) {
    taskENTER_CRITICAL(&guard); connection = BLE_HS_CONN_HANDLE_NONE; subscribed = false; taskEXIT_CRITICAL(&guard);
    ESP_LOGW("fishing_ble", "Host reset: %d", reason);
}
static void host_task(void *arg) { (void)arg; nimble_port_run(); vTaskDelete(NULL); }
esp_err_t fishing_ble_start(void) {
    uint8_t mac[6];
    esp_err_t err = esp_read_mac(mac, ESP_MAC_BT);
    if (err != ESP_OK) return err;
    snprintf(name, sizeof(name), "Lakeside-%02X%02X", mac[4], mac[5]);
    err = nimble_port_init();
    if (err != ESP_OK) return err;
    ble_svc_gap_init(); ble_svc_gatt_init();
    if (ble_svc_gap_device_name_set(name) || ble_gatts_count_cfg(services) || ble_gatts_add_svcs(services)) {
        nimble_port_deinit(); return ESP_FAIL;
    }
    ble_hs_cfg.sync_cb = synced; ble_hs_cfg.reset_cb = reset_cb;
    if (xTaskCreate(host_task, "lake_ble", 4096, NULL, 5, NULL) != pdPASS) {
        nimble_port_deinit(); return ESP_ERR_NO_MEM;
    }
    return ESP_OK;
}
esp_err_t fishing_ble_send(const uint8_t frame[20]) {
    taskENTER_CRITICAL(&guard); uint16_t conn = connection; bool notify = subscribed; taskEXIT_CRITICAL(&guard);
    if (conn == BLE_HS_CONN_HANDLE_NONE || !notify) return ESP_ERR_INVALID_STATE;
    struct os_mbuf *mbuf = ble_hs_mbuf_from_flat(frame, 20);
    if (!mbuf) return ESP_ERR_NO_MEM;
    // notify_custom consumes mbuf on both success and failure.
    return ble_gatts_notify_custom(conn, value_handle, mbuf) == 0 ? ESP_OK : ESP_FAIL;
}
bool fishing_ble_connected(void) {
    taskENTER_CRITICAL(&guard); bool connected = connection != BLE_HS_CONN_HANDLE_NONE && subscribed; taskEXIT_CRITICAL(&guard);
    return connected;
}
const char *fishing_ble_name(void) { return name[0] ? name : "Lakeside"; }
