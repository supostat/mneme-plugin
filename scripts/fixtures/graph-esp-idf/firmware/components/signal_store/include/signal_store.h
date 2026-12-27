#pragma once

#include <stdint.h>
#include "config.h"

typedef enum {
    SIGNAL_SPEED,
    SIGNAL_RPM,
} signal_id_t;

typedef struct {
    signal_id_t id;
    float value;
} signal_sample_t;

typedef void (*signal_listener_cb)(const signal_sample_t *sample);

typedef float signal_values_t[SIGNAL_COUNT];

void signal_store_init(void);
int signal_store_get(signal_id_t id, float *out);
void signal_store_subscribe(signal_listener_cb listener);
