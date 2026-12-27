#include "uds.h"
#include "signal_store.h"

int uds_handle_request(const uint8_t *frame, size_t length)
{
    float rpm = 0.0f;
    (void)frame;
    (void)length;
    return signal_store_get(SIGNAL_RPM, &rpm);
}
