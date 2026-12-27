#include <stddef.h>
#include <stdint.h>

uint16_t crc16(const uint8_t *data, size_t length)
{
    uint16_t crc = 0xffff;
    for (size_t index = 0; index < length; index++) {
        crc ^= data[index];
    }
    return crc;
}
