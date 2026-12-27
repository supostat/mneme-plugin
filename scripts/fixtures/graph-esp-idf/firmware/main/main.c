#include "ui.h"
#include "signal_store.h"

void app_main(void)
{
    signal_store_init();
    ui_init();
}
