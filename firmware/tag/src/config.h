/* SPDX-License-Identifier: GPL-3.0-or-later */
#ifndef CONFIG_H_
#define CONFIG_H_

#include <stdbool.h>
#include <stdint.h>
#include <zephyr/toolchain.h>

/* Stored in flash and exchanged over Bluetooth, little endian */
struct tag_config {
	uint8_t type;
	uint16_t tag_id;
	uint16_t site;
	uint8_t zone;
	uint8_t pair;
	uint16_t interval_ms; /* idle advertising interval */
	int8_t rssi_1m;
} __packed;

#define TAG_INTERVAL_MIN_MS 250
#define TAG_INTERVAL_MAX_MS 5000

extern struct tag_config tag_config;

int config_init(void);
bool config_valid(const struct tag_config *c);
int config_save(const struct tag_config *c);

/* PIN 0 means "no PIN set" */
bool pin_matches(uint32_t pin);
bool pin_is_set(void);
int pin_save(uint32_t pin);

#endif /* CONFIG_H_ */
