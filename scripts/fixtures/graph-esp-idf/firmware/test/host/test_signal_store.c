#include "unity.h"
#include "signal_store.h"

void test_signal_store_starts_at_zero(void)
{
    float speed = 1.0f;
    signal_store_init();
    signal_store_get(SIGNAL_SPEED, &speed);
    TEST_ASSERT_EQUAL_FLOAT(0.0f, speed);
}
