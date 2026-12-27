#pragma once

#include <stddef.h>
#include <stdint.h>

int uds_handle_request(const uint8_t *frame, size_t length);
void uds_session_reset(void);
