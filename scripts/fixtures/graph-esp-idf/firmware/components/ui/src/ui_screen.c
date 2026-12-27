#include "ui.h"
#include "ui_tokens.h"

static const ui_palette_t palette = {0x00ff00, 0x000000};

const ui_palette_t *ui_palette(void)
{
    return &palette;
}
