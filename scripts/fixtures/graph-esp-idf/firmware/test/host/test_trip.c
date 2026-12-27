#include "unity.h"
# include "trip.h"

void test_trip_starts_at_zero(void)
{
    TEST_ASSERT_EQUAL_INT(0, trip_distance_m());
}
