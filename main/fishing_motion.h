#pragma once
#include <stdbool.h>
#include <stdint.h>

typedef struct {
    unsigned count;
    int32_t sum[3];
    int16_t bias[3];
    int16_t previous[3];
    int64_t gyro_square[3];
    int32_t accel_sum[3];
    int64_t accel_square[3];
    bool ready;
} fishing_bias_t;
void fishing_bias_reset(fishing_bias_t *bias);
bool fishing_bias_request_reset(fishing_bias_t *bias, bool controller_connected);
void fishing_bias_update(fishing_bias_t *bias, const int16_t accel[3], const int16_t gyro[3]);
void fishing_encode(uint8_t out[20], uint16_t seq, uint16_t ms, uint8_t buttons,
                    uint8_t battery, bool valid, const fishing_bias_t *bias,
                    const int16_t accel[3], const int16_t gyro[3]);
