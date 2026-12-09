#pragma once
#include <stdint.h>
#include <stdbool.h>
#include "esp_err.h"
esp_err_t fishing_ble_start(void);
esp_err_t fishing_ble_send(const uint8_t frame[20]);
bool fishing_ble_connected(void);
const char *fishing_ble_name(void);
