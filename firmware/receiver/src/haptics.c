/* SPDX-License-Identifier: GPL-3.0-or-later */
#include <zephyr/drivers/gpio.h>
#include <zephyr/kernel.h>

#include "haptics.h"
#include "obb_protocol.h"

#define SHORT_MS 90 /* a coin motor needs about this long to be felt */
#define LONG_MS  350
#define GAP_MS   130
#define PAUSE_MS 350

static const struct gpio_dt_spec motor = GPIO_DT_SPEC_GET(DT_ALIAS(motor), gpios);
static const char *next;

static void step(struct k_work *work);
static K_WORK_DELAYABLE_DEFINE(step_work, step);

static void step(struct k_work *work)
{
	int wait_ms;

	if (gpio_pin_get_dt(&motor) > 0) {
		gpio_pin_set_dt(&motor, 0);
		wait_ms = GAP_MS;
	} else if (next == NULL || *next == '\0') {
		next = NULL;
		return;
	} else {
		switch (*next++) {
		case '.':
			gpio_pin_set_dt(&motor, 1);
			wait_ms = SHORT_MS;
			break;
		case '-':
			gpio_pin_set_dt(&motor, 1);
			wait_ms = LONG_MS;
			break;
		default:
			wait_ms = PAUSE_MS;
			break;
		}
	}
	k_work_reschedule(&step_work, K_MSEC(wait_ms));
}

int haptics_init(void)
{
	return gpio_pin_configure_dt(&motor, GPIO_OUTPUT_INACTIVE);
}

void haptics_stop(void)
{
	next = NULL;
	(void)k_work_cancel_delayable(&step_work);
	gpio_pin_set_dt(&motor, 0);
}

void haptics_play(const char *pattern)
{
	haptics_stop();
	next = pattern;
	k_work_reschedule(&step_work, K_NO_WAIT);
}

bool haptics_busy(void)
{
	return next != NULL || gpio_pin_get_dt(&motor) > 0;
}

const char *haptics_for_type(unsigned int type)
{
	switch (type) {
	case OBB_BRAILLE_SIGN:
		return ".";
	case OBB_INFO_POINT:
		return "..";
	case OBB_DOOR:
		return "...";
	case OBB_EXIT:
		return "-";
	case OBB_ELEVATOR:
		return "--";
	case OBB_STAIRS:
		return "---";
	case OBB_DOOR_LEFT:
		return "... .";
	case OBB_DOOR_RIGHT:
		return "... ..";
	case OBB_STAIRS_LEFT:
		return "--- .";
	case OBB_STAIRS_RIGHT:
		return "--- ..";
	default:
		return ". -";
	}
}
