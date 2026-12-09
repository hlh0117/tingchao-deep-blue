#pragma once
#include <stdint.h>
#include "esp_err.h"

/* Uses only the BSP-owned shared I2C bus. Call from one worker task.
 * Raw little-endian readings: acceleration 4096 LSB/g, gyro 16 LSB/(deg/s).
 * Read may block up to bounded I2C timeouts. NOT_FINISHED means no fresh,
 * coherent sample; do not forward it as valid data. */
typedef struct { int16_t accel[3]; int16_t gyro[3]; } bsp_qmi8658a_sample_t;
esp_err_t bsp_qmi8658a_init(void);
esp_err_t bsp_qmi8658a_read(bsp_qmi8658a_sample_t *sample);
