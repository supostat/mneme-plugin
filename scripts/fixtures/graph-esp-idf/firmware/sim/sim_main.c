#include <stdio.h>
#include "signal_store.h"
#include <ui.h>
#include "../components/ui/include/ui_tokens.h"
#include "config.h"
#include "sim_bus.h"
#ifdef SIM_WITH_TRIP
  #include "trip.h"
#endif

int main(void)
{
    signal_store_init();
    sim_bus_start();
    printf("accent %u\n", (unsigned)ui_palette()->accent);
    return 0;
}
