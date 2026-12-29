/* SPDX-License-Identifier: GPL-3.0-or-later */
#include <string.h>

#include <zephyr/drivers/hwinfo.h>
#include <zephyr/kernel.h>
#include <zephyr/settings/settings.h>

#include "config.h"
#include "obb_protocol.h"

struct tag_config tag_config = {
	.type = OBB_BRAILLE_SIGN,
	.interval_ms = 2000,
};

static uint32_t pin;

bool config_valid(const struct tag_config *c)
{
	return c->type >= OBB_BRAILLE_SIGN && c->type <= OBB_TYPE_LAST &&
	       c->interval_ms >= TAG_INTERVAL_MIN_MS && c->interval_ms <= TAG_INTERVAL_MAX_MS;
}

static int on_setting(const char *name, size_t len, settings_read_cb read, void *arg)
{
	if (settings_name_steq(name, "config", NULL) && len == sizeof(tag_config)) {
		struct tag_config stored;

		if (read(arg, &stored, sizeof(stored)) == sizeof(stored) && config_valid(&stored)) {
			tag_config = stored;
		}
	} else if (settings_name_steq(name, "pin", NULL) && len == sizeof(pin)) {
		(void)read(arg, &pin, sizeof(pin));
	}
	return 0;
}

SETTINGS_STATIC_HANDLER_DEFINE(obb, "obb", NULL, on_setting, NULL, NULL);

int config_init(void)
{
	uint8_t id[8];
	int err;

	/* Until it is configured, a tag gets its number from the chip serial */
	if (hwinfo_get_device_id(id, sizeof(id)) >= 2) {
		tag_config.tag_id = id[sizeof(id) - 2] | (id[sizeof(id) - 1] << 8);
	}
	err = settings_subsys_init();
	return err ? err : settings_load_subtree("obb");
}

int config_save(const struct tag_config *c)
{
	int err = settings_save_one("obb/config", c, sizeof(*c));

	if (!err) {
		tag_config = *c;
	}
	return err;
}

bool pin_matches(uint32_t value)
{
	return value == pin;
}

bool pin_is_set(void)
{
	return pin != 0;
}

int pin_save(uint32_t value)
{
	int err = settings_save_one("obb/pin", &value, sizeof(value));

	if (!err) {
		pin = value;
	}
	return err;
}
