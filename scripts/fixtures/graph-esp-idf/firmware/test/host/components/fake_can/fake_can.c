#include "signal_store.h"

void fake_can_feed_speed(float speed)
{
    (void)speed;
    signal_store_init();
}
