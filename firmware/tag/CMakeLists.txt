cmake_minimum_required(VERSION 3.20.0)
find_package(Zephyr REQUIRED HINTS $ENV{ZEPHYR_BASE})
project(obb_tag)

target_include_directories(app PRIVATE ../common)
target_sources(app PRIVATE src/main.c src/config.c src/setup_service.c)
