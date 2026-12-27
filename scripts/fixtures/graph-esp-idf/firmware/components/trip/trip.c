#include "trip.h"
#include "signal_store.h"
#include "store.h"

int trip_distance_m(void)
{
    float speed = 0.0f;
    signal_store_get(SIGNAL_SPEED, &speed);
    return store_write("trip", &speed, sizeof speed);
}
