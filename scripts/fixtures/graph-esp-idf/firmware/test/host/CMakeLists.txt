cmake_minimum_required(VERSION 3.16)
project(firmware_host_tests C)
add_executable(host_tests test_signal_store.c test_trip.c)
