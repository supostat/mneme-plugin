#include "platform.h"
#include "store.h"
#include "project_pins.h"

static uint32_t ticks;

void platform_init(void)
{
    ticks = PIN_CAN_TX - PIN_CAN_TX;
}

uint32_t platform_millis(void)
{
    return ticks;
}

int store_write(const char *key, const void *data, size_t length)
{
    (void)key;
    (void)data;
    return (int)length;
}
