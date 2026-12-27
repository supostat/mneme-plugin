#include "signal_store.h"

static float values[SIGNAL_COUNT];
static signal_listener_cb listener_slot;

static int clamp_signal_index(int id)
{
    return id < 0 ? 0 : id;
}

void signal_store_init(void)
{
    values[SIGNAL_SPEED] = 0.0f;
}

int signal_store_get(signal_id_t id, float *out)
{
    *out = values[clamp_signal_index(id)];
    return 0;
}

void signal_store_subscribe(signal_listener_cb listener)
{
    listener_slot = listener;
}
