#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "../components/bsp/src/bsp_qmi8658a.c"

static uint8_t regs[256];
static uint32_t clock_value = 1;
static int torn, io_failure, mismatch, writes, removals;
esp_err_t bsp_i2c_init(void) { return ESP_OK; }
i2c_master_bus_handle_t bsp_i2c_bus(void) { return (void *)1; }
esp_err_t i2c_master_probe(i2c_master_bus_handle_t bus, uint16_t address, int timeout) {
    assert(bus == (void *)1 && timeout == 30); return address == 0x6b ? ESP_OK : ESP_FAIL;
}
esp_err_t i2c_master_bus_add_device(i2c_master_bus_handle_t bus, const i2c_device_config_t *c, i2c_master_dev_handle_t *dev) {
    assert(bus == (void *)1 && c->device_address == 0x6b && c->scl_speed_hz == 400000);
    *dev = (void *)2; return ESP_OK;
}
esp_err_t i2c_master_bus_rm_device(i2c_master_dev_handle_t dev) { assert(dev == (void *)2); ++removals; return ESP_OK; }
esp_err_t i2c_master_transmit_receive(i2c_master_dev_handle_t dev, const uint8_t *reg, size_t n, uint8_t *data, size_t len, int timeout) {
    assert(dev == (void *)2 && n == 1 && timeout == 30);
    if (io_failure) return ESP_FAIL;
    if (*reg == 0x30) {
        if (torn) ++clock_value;
        data[0] = clock_value; data[1] = clock_value >> 8; data[2] = clock_value >> 16;
    } else { memcpy(data, regs + *reg, len); if (mismatch && *reg == 0x02) data[0] ^= 1; }
    return ESP_OK;
}
esp_err_t i2c_master_transmit(i2c_master_dev_handle_t dev, const uint8_t *data, size_t len, int timeout) {
    assert(dev == (void *)2 && len == 2 && timeout == 30); regs[data[0]] = data[1]; ++writes; return ESP_OK;
}
int main(void) {
    assert(bsp_qmi8658a_init() == ESP_ERR_NOT_FOUND); assert(writes == 0 && removals == 1);
    regs[0] = 0x05; mismatch = 1;
    assert(bsp_qmi8658a_init() == ESP_ERR_INVALID_RESPONSE); assert(sensor == NULL);
    mismatch = 0; assert(bsp_qmi8658a_init() == ESP_OK);
    assert(regs[2] == 0x40 && regs[3] == 0x26 && regs[4] == 0x76 && regs[8] == 3);
    int old_writes = writes; assert(bsp_qmi8658a_init() == ESP_OK && writes == old_writes);
    assert(bsp_qmi8658a_read(NULL) == ESP_ERR_INVALID_ARG);
    regs[0x35] = 0xff; regs[0x36] = 0xff; regs[0x39] = 0; regs[0x3a] = 16;
    regs[0x3b] = 0x80; regs[0x3c] = 0xff;
    bsp_qmi8658a_sample_t sample = {0};
    assert(bsp_qmi8658a_read(&sample) == ESP_OK);
    assert(sample.accel[0] == -1 && sample.accel[2] == 4096 && sample.gyro[0] == -128);
    assert(bsp_qmi8658a_read(&sample) == ESP_ERR_NOT_FINISHED);
    torn = 1; assert(bsp_qmi8658a_read(&sample) == ESP_ERR_NOT_FINISHED); torn = 0;
    assert(sample.accel[2] == 4096); // Rejected samples never overwrite output.
    io_failure = 1; assert(bsp_qmi8658a_read(&sample) == ESP_FAIL); io_failure = 0;
    ++clock_value; regs[0x3b] = 0; regs[0x3c] = 0x80;
    assert(bsp_qmi8658a_read(&sample) == ESP_ERR_INVALID_RESPONSE);
    puts("QMI address, identity, readback, coherent burst, errors and signed values: PASS");
    return 0;
}
