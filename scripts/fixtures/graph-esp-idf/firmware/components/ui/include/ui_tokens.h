#pragma once

#include <stdint.h>

typedef struct {
    uint32_t accent;
    uint32_t background;
} ui_palette_t;

const ui_palette_t *ui_palette(void);
