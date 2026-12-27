#pragma once

#include <stdint.h>

void platform_init(void);
uint32_t platform_millis(void);
/* kept for the old bootloader */uint32_t platform_boot_ticks(void);
