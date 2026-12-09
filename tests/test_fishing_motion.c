#include "fishing_motion.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>
#include <limits.h>
#include "fixtures/fishing_stationary_noise.h"

int main(void) {
    fishing_bias_t bias; fishing_bias_reset(&bias);
    int16_t accel[] = {0, 0, 4096}, gyro[] = {8, -16, 24};
    for (int i = 0; i < 99; ++i) fishing_bias_update(&bias, accel, gyro);
    assert(!bias.ready);
    fishing_bias_update(&bias, accel, gyro);
    assert(bias.ready && bias.bias[0] == 8 && bias.bias[1] == -16 && bias.bias[2] == 24);
    uint8_t frame[20];
    fishing_encode(frame, 65535, 65534, 7, 88, true, &bias, accel, gyro);
    assert(frame[0] == 1 && frame[1] == 3 && frame[2] == 7 && frame[3] == 88);
    assert(frame[4] == 255 && frame[5] == 255 && frame[6] == 254 && frame[7] == 255);
    assert(frame[12] == 0 && frame[13] == 16);
    for (int i = 14; i < 20; ++i) assert(frame[i] == 0);
    // A connected long-OK charge must retain gyro zero and button telemetry.
    assert(!fishing_bias_request_reset(&bias, true));
    assert(bias.ready && bias.count == 100);
    fishing_encode(frame, 0, 0, 4, 88, true, &bias, accel, gyro);
    assert(frame[1] == 3 && frame[2] == 4);
    assert(fishing_bias_request_reset(&bias, false));
    assert(!bias.ready && bias.count == 0);
    for (int i = 0; i < 100; ++i) fishing_bias_update(&bias, accel, gyro);
    assert(bias.ready);
    gyro[0] = INT16_MAX; bias.bias[0] = -16;
    fishing_encode(frame, 0, 0, 255, 255, true, &bias, accel, gyro);
    assert(frame[14] == 255 && frame[15] == 127 && frame[2] == 7 && frame[3] == 255);
    fishing_encode(frame, 0, 0, 0, 200, false, &bias, accel, gyro);
    assert(frame[1] == 2 && frame[3] == 255);
    for (int i = 8; i < 20; ++i) assert(frame[i] == 0);
    fishing_bias_reset(&bias);
    for (int i = 0; i < 110; ++i) fishing_bias_update(&bias, accel, gyro);
    assert(!bias.ready && bias.count == 0);
    gyro[0] = 0;
    int16_t offset_gravity[] = {-58, 45, -4379};
    for (int i = 0; i < 100; ++i) fishing_bias_update(&bias, offset_gravity, gyro);
    assert(bias.ready); // Measured approximately 1.069g on a stationary board.
    fishing_bias_reset(&bias);
    int16_t impact[] = {0, 0, 6000};
    for (int i = 0; i < 110; ++i) fishing_bias_update(&bias, impact, gyro);
    assert(!bias.ready && bias.count == 0);
    // Real tabletop jitter may exceed 0.625 dps between adjacent samples.
    fishing_bias_reset(&bias);
    for (int i = 0; i < 100; ++i) {
        int16_t noisy[] = {(int16_t)(16 + (i % 2 ? 6 : -6)), 53, 5};
        fishing_bias_update(&bias, offset_gravity, noisy);
    }
    assert(bias.ready && bias.bias[0] == 16 && bias.bias[1] == 53);
    // Wobbling over the full window is not accepted just because each step is small.
    fishing_bias_reset(&bias);
    for (int i = 0; i < 200; ++i) {
        int16_t moving[] = {(int16_t)(i % 2 ? 24 : -24), 0, 0};
        fishing_bias_update(&bias, offset_gravity, moving);
    }
    assert(!bias.ready);
    fishing_bias_reset(&bias);
    for (int i = 0; i < 200; ++i) {
        int16_t changing_gravity[] = {(int16_t)(i % 2 ? 100 : -100), 0, 4096};
        int16_t quiet[] = {0,0,0};
        fishing_bias_update(&bias, changing_gravity, quiet);
    }
    assert(!bias.ready);
    fishing_bias_reset(&bias);
    for (unsigned i = 0; i < sizeof(stationary_samples) / sizeof(stationary_samples[0]); ++i) {
        fishing_bias_update(&bias, stationary_samples[i], stationary_samples[i] + 3);
        if (i < 99) assert(!bias.ready);
    }
    assert(bias.ready && bias.count == 100);
    fishing_bias_reset(&bias);
    gyro[0] = 0;
    int16_t freefall[] = {0, 0, 0};
    for (int i = 0; i < 110; ++i) fishing_bias_update(&bias, freefall, gyro);
    assert(!bias.ready && bias.count == 0);
    puts("Fishing calibration and 20-byte BLE encoding: PASS");
    return 0;
}
