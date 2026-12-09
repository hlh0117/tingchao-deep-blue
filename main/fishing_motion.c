#include "fishing_motion.h"
#include <stdlib.h>
#include <string.h>
#include <limits.h>

void fishing_bias_reset(fishing_bias_t *bias) { memset(bias, 0, sizeof(*bias)); }
bool fishing_bias_request_reset(fishing_bias_t *bias, bool controller_connected) {
    // Long OK belongs to the game's charge action while connected.
    if (controller_connected) return false;
    fishing_bias_reset(bias);
    return true;
}
void fishing_bias_update(fishing_bias_t *bias, const int16_t accel[3], const int16_t gyro[3]) {
    if (bias->ready) return;
    int64_t norm = 0;
    bool stable = true;
    for (int i = 0; i < 3; ++i) {
        norm += (int32_t)accel[i] * (int32_t)accel[i];
        if (abs((int)gyro[i]) > 160 ||
            (bias->count && abs((int)gyro[i] - bias->previous[i]) > 64)) stable = false;
    }
    // Allow stationary accelerometer offset found on the actual boards (1.069g),
    // while keeping the angular-rate/jitter gates and rejecting freefall/impacts.
    // 0.8g..1.2g at 4096 LSB/g; this estimates gyro zero, not accel scale.
    if (norm < 10737418LL || norm > 24159191LL || !stable) {
        fishing_bias_reset(bias); return;
    }
    for (int i = 0; i < 3; ++i) {
        bias->sum[i] += gyro[i]; bias->previous[i] = gyro[i];
        bias->gyro_square[i] += (int32_t)gyro[i] * gyro[i];
        bias->accel_sum[i] += accel[i];
        bias->accel_square[i] += (int32_t)accel[i] * accel[i];
    }
    if (++bias->count >= 100) {
        // Judge a complete stationary window, not sub-degree adjacent noise.
        // DF86 measured 0.38 dps std but 1.375 dps single-step jitter at rest.
        // Retain absolute-rate/gravity gates; reject window std >0.75 dps
        // or >0.0078125 g per axis, including steady handheld wobble.
        const int64_t n = bias->count;
        for (int i = 0; i < 3; ++i) {
            if (n * bias->gyro_square[i] - (int64_t)bias->sum[i] * bias->sum[i] > n * n * 144 ||
                n * bias->accel_square[i] - (int64_t)bias->accel_sum[i] * bias->accel_sum[i] > n * n * 1024) {
                fishing_bias_reset(bias); return;
            }
        }
        for (int i = 0; i < 3; ++i) bias->bias[i] = (int16_t)(bias->sum[i] / (int32_t)bias->count);
        bias->ready = true;
    }
}
static void put16(uint8_t *p, uint16_t value) { p[0] = (uint8_t)value; p[1] = (uint8_t)(value >> 8); }
void fishing_encode(uint8_t out[20], uint16_t seq, uint16_t ms, uint8_t buttons,
                    uint8_t battery, bool valid, const fishing_bias_t *bias,
                    const int16_t accel[3], const int16_t gyro[3]) {
    memset(out, 0, 20); out[0] = 1;
    out[1] = (valid ? 1 : 0) | (bias->ready ? 2 : 0);
    out[2] = buttons & 7; out[3] = battery <= 100 ? battery : 255;
    put16(out + 4, seq); put16(out + 6, ms);
    for (int i = 0; i < 3; ++i) {
        int value = (int)gyro[i] - (bias->ready ? bias->bias[i] : 0);
        if (value > INT16_MAX) value = INT16_MAX;
        if (value < INT16_MIN) value = INT16_MIN;
        put16(out + 8 + i * 2, valid ? (uint16_t)accel[i] : 0);
        put16(out + 14 + i * 2, valid ? (uint16_t)(int16_t)value : 0);
    }
}
