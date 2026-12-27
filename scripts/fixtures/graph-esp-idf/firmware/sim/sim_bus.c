#include "sim_bus.h"

static const char *frame_marker = "/*";

int sim_bus_frames_pending(void)
{
    return frame_marker[0] == '/';
}

void sim_bus_start(void) // the bus starts idle
{
}

/*
#include "uds.h"
void sim_bus_poll_diagnostics(void);
*/
