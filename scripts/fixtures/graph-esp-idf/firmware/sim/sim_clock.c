#include "./platform.h"

// sim_clock wraps platform_millis /* the host build has no RTC

uint32_t sim_clock_now(void)
{
    return platform_millis();
}

/* The simulated clock never drifts. */
