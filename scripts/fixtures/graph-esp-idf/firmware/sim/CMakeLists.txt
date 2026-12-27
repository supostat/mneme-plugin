cmake_minimum_required(VERSION 3.16)
project(firmware_sim C)
add_executable(firmware_sim sim_main.c sim_bus.c sim_clock.c)
