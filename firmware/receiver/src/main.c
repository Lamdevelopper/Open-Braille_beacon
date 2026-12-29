/* SPDX-License-Identifier: GPL-3.0-or-later
 * Open Braille Beacon wearable receiver.
 *
 * STANDBY --press--> SCAN --> SELECT --long press--> GUIDE --> ARRIVED
 *
 * Short press: next destination. Long press: confirm, or cancel guidance.
 * Only the chosen tag can make the receiver vibrate while guiding.
 * Holding the button for 10 s opens the USB drive for firmware updates.
 */
#include <hal/nrf_power.h>
#include <zephyr/bluetooth/bluetooth.h>
#include <zephyr/drivers/gpio.h>
#include <zephyr/drivers/hwinfo.h>
#include <zephyr/drivers/sensor.h>
#include <zephyr/kernel.h>
#include <zephyr/sys/poweroff.h>
#include <zephyr/sys/reboot.h>

#include "guide.h"
#include "haptics.h"
#include "obb_protocol.h"

#define MAX_TAGS       12
#define SCAN_MS        7000 /* at least three advertisements of an idle tag */
#define LONG_PRESS     K_MSEC(700)
#define DEBOUNCE       K_MSEC(25)
#define UPDATE_PRESS   K_SECONDS(10)
#define UPDATE_MAGIC   0x57 /* asks the XIAO bootloader for USB drive mode */
#define LOW_BATTERY_MV 3500
#define STANDBY_OFF    K_MINUTES(10)
#define SELECT_TIMEOUT K_SECONDS(60)

enum state {
	STATE_STANDBY,
	STATE_SCAN,
	STATE_SELECT,
	STATE_GUIDE,
};

struct tag {
	bt_addr_le_t addr;
	struct obb_beacon beacon;
	int8_t rssi;
};

static const struct gpio_dt_spec button = GPIO_DT_SPEC_GET(DT_ALIAS(button), gpios);

static enum state state;
static struct tag tags[MAX_TAGS];
static size_t tag_count;
static size_t selected;
static struct guide guide;
static bool button_down;
static bool long_done;

/* The work queue owns all state. Bluetooth reports arrive through a queue. */
struct report {
	bt_addr_le_t addr;
	struct obb_beacon beacon;
	int8_t rssi;
	int64_t time_ms;
};
K_MSGQ_DEFINE(reports, sizeof(struct report), 16, 8);

static void handle_reports(struct k_work *work);
static void tick(struct k_work *work);
static void beat(struct k_work *work);
static void debounce(struct k_work *work);
static void long_press(struct k_work *work);
static void update_press(struct k_work *work);
static void open_usb_drive(struct k_work *work);

static K_WORK_DEFINE(report_work, handle_reports);
static K_WORK_DELAYABLE_DEFINE(tick_work, tick);
static K_WORK_DELAYABLE_DEFINE(beat_work, beat);
static K_WORK_DELAYABLE_DEFINE(debounce_work, debounce);
static K_WORK_DELAYABLE_DEFINE(long_work, long_press);
static K_WORK_DELAYABLE_DEFINE(update_work, update_press);
static K_WORK_DELAYABLE_DEFINE(usb_work, open_usb_drive);

/* --- Radio ----------------------------------------------------------------- */

static bool find_beacon(struct bt_data *data, void *user)
{
	struct report *r = user;

	if (data->type == BT_DATA_SVC_DATA128 && obb_decode(data->data, data->data_len, &r->beacon)) {
		r->time_ms = k_uptime_get();
		return false;
	}
	return true;
}

static void on_advertisement(const bt_addr_le_t *addr, int8_t rssi, uint8_t type,
			     struct net_buf_simple *data)
{
	struct report r = {.rssi = rssi, .time_ms = -1};

	if (type == BT_GAP_ADV_TYPE_SCAN_RSP) {
		return;
	}
	bt_addr_le_copy(&r.addr, addr);
	bt_data_parse(data, find_beacon, &r);
	if (r.time_ms >= 0 && k_msgq_put(&reports, &r, K_NO_WAIT) == 0) {
		k_work_submit(&report_work);
	}
}

static int listen(bool only_selected)
{
	struct bt_le_scan_param param = {
		/* Scan requests tell the chosen tag to advertise faster */
		.type = only_selected ? BT_LE_SCAN_TYPE_ACTIVE : BT_LE_SCAN_TYPE_PASSIVE,
		.options = only_selected ? BT_LE_SCAN_OPT_FILTER_ACCEPT_LIST : BT_LE_SCAN_OPT_NONE,
		.interval = BT_GAP_SCAN_FAST_INTERVAL,
		.window = BT_GAP_SCAN_FAST_INTERVAL,
	};

	(void)bt_le_scan_stop();
	if (only_selected) {
		(void)bt_le_filter_accept_list_clear();
		(void)bt_le_filter_accept_list_add(&tags[selected].addr);
	}
	return bt_le_scan_start(&param, on_advertisement);
}

/* --- States ---------------------------------------------------------------- */

static void enter_standby(void)
{
	state = STATE_STANDBY;
	(void)bt_le_scan_stop();
	(void)k_work_cancel_delayable(&beat_work);
	k_work_reschedule(&tick_work, STANDBY_OFF);
}

static bool battery_low(void)
{
#if DT_NODE_EXISTS(DT_NODELABEL(battery))
	const struct device *battery = DEVICE_DT_GET(DT_NODELABEL(battery));
	struct sensor_value volts;

	return device_is_ready(battery) && sensor_sample_fetch(battery) == 0 &&
	       sensor_channel_get(battery, SENSOR_CHAN_VOLTAGE, &volts) == 0 &&
	       sensor_value_to_milli(&volts) < LOW_BATTERY_MV;
#else
	return false;
#endif
}

static void enter_scan(void)
{
	state = STATE_SCAN;
	tag_count = 0;
	selected = 0;
	/* Say it before leaving, not when it dies halfway */
	haptics_play(battery_low() ? HAPTIC_CHARGE_ME : HAPTIC_SCANNING);
	if (listen(false) != 0) {
		haptics_play(HAPTIC_NOTHING);
		enter_standby();
		return;
	}
	k_work_reschedule(&tick_work, K_MSEC(SCAN_MS));
}

static void announce_selected(void)
{
	haptics_play(haptics_for_type(tags[selected].beacon.type));
	k_work_reschedule(&tick_work, SELECT_TIMEOUT);
}

static void enter_select(void)
{
	(void)bt_le_scan_stop();
	if (tag_count == 0) {
		haptics_play(HAPTIC_NOTHING);
		enter_standby();
		return;
	}
	/* Strongest first: it is usually the closest */
	for (size_t i = 1; i < tag_count; i++) {
		struct tag t = tags[i];
		size_t j = i;

		for (; j > 0 && tags[j - 1].rssi < t.rssi; j--) {
			tags[j] = tags[j - 1];
		}
		tags[j] = t;
	}
	state = STATE_SELECT;
	selected = 0;
	announce_selected();
}

static void enter_guide(void)
{
	state = STATE_GUIDE;
	guide_start(&guide, tags[selected].beacon.rssi_1m, k_uptime_get());
	haptics_play(HAPTIC_CONFIRMED);
	if (listen(true) != 0) {
		haptics_play(HAPTIC_LOST);
		enter_standby();
		return;
	}
	k_work_cancel_delayable(&tick_work);
	k_work_reschedule(&beat_work, K_MSEC(1500));
}

static void handle_reports(struct k_work *work)
{
	struct report r;

	while (k_msgq_get(&reports, &r, K_NO_WAIT) == 0) {
		size_t i;

		if (state == STATE_GUIDE) {
			if (bt_addr_le_eq(&r.addr, &tags[selected].addr)) {
				guide_packet(&guide, r.rssi, r.time_ms);
			}
			continue;
		}
		if (state != STATE_SCAN) {
			continue;
		}
		for (i = 0; i < tag_count && !bt_addr_le_eq(&tags[i].addr, &r.addr); i++) {
		}
		if (i == tag_count) {
			if (tag_count == MAX_TAGS) {
				continue;
			}
			tags[tag_count++] = (struct tag){.rssi = INT8_MIN};
		}
		tags[i].addr = r.addr;
		tags[i].beacon = r.beacon;
		tags[i].rssi = MAX(tags[i].rssi, r.rssi);
	}
}

static void tick(struct k_work *work)
{
	switch (state) {
	case STATE_SCAN:
		enter_select();
		break;
	case STATE_SELECT:
		enter_standby();
		break;
	case STATE_STANDBY:
		/* Nobody is using it: turn off. The button wakes it up. */
		haptics_stop();
		(void)gpio_pin_interrupt_configure_dt(&button, GPIO_INT_LEVEL_ACTIVE);
		sys_poweroff();
		break;
	default:
		break;
	}
}

/* Heartbeat of guide mode: the closer, the faster */
static void beat(struct k_work *work)
{
	uint32_t next_ms;

	if (state != STATE_GUIDE) {
		return;
	}
	switch (guide_tick(&guide, k_uptime_get())) {
	case ZONE_ARRIVED:
		haptics_play(HAPTIC_ARRIVED);
		enter_standby();
		return;
	case ZONE_NEAR:
		haptics_play(HAPTIC_BEAT);
		next_ms = 450;
		break;
	case ZONE_MEDIUM:
		haptics_play(HAPTIC_BEAT);
		next_ms = 1000;
		break;
	case ZONE_FAR:
		haptics_play(HAPTIC_BEAT);
		next_ms = 2200;
		break;
	default:
		/* Stay silent while waiting for the first packet, then say so */
		if (k_uptime_get() - guide.heard_ms > GUIDE_LOST_MS) {
			haptics_play(HAPTIC_LOST);
			next_ms = 5000;
		} else {
			next_ms = 300;
		}
		break;
	}
	k_work_reschedule(&beat_work, K_MSEC(next_ms));
}

/* --- Button ----------------------------------------------------------------- */

static void short_press(void)
{
	switch (state) {
	case STATE_STANDBY:
		enter_scan();
		break;
	case STATE_SELECT:
		selected = (selected + 1) % tag_count;
		announce_selected();
		break;
	default:
		break; /* a tap never cancels guidance by accident */
	}
}

static void long_press(struct k_work *work)
{
	if (!button_down) {
		return;
	}
	long_done = true;
	switch (state) {
	case STATE_SELECT:
		enter_guide();
		break;
	case STATE_SCAN:
	case STATE_GUIDE:
		haptics_play(HAPTIC_CANCELLED);
		enter_standby();
		break;
	default:
		enter_scan();
		break;
	}
}

static void open_usb_drive(struct k_work *work)
{
	nrf_power_gpregret_set(NRF_POWER, 0, UPDATE_MAGIC);
	sys_reboot(SYS_REBOOT_COLD);
}

static void update_press(struct k_work *work)
{
	if (button_down) {
		enter_standby();
		haptics_play(HAPTIC_UPDATE);
		k_work_reschedule(&usb_work, K_SECONDS(3)); /* after the pattern */
	}
}

static void debounce(struct k_work *work)
{
	bool down = gpio_pin_get_dt(&button) > 0;

	if (down == button_down) {
		return;
	}
	button_down = down;
	if (down) {
		long_done = false;
		k_work_reschedule(&long_work, LONG_PRESS);
		k_work_reschedule(&update_work, UPDATE_PRESS);
	} else {
		k_work_cancel_delayable(&long_work);
		k_work_cancel_delayable(&update_work);
		if (!long_done) {
			short_press();
		}
	}
}

static void on_button(const struct device *port, struct gpio_callback *cb, uint32_t pins)
{
	k_work_reschedule(&debounce_work, DEBOUNCE);
}

/* Static random address that tags recognize as a receiver */
static int use_receiver_address(void)
{
	uint8_t id[8] = {0};
	bt_addr_le_t addr = {.type = BT_ADDR_LE_RANDOM};

	(void)hwinfo_get_device_id(id, sizeof(id));
	addr.a.val[0] = id[7];
	addr.a.val[1] = id[6];
	addr.a.val[2] = id[5];
	addr.a.val[3] = OBB_RECEIVER_ADDR_0;
	addr.a.val[4] = OBB_RECEIVER_ADDR_1;
	addr.a.val[5] = OBB_RECEIVER_ADDR_2;
	return bt_id_create(&addr, NULL);
}

int main(void)
{
	static struct gpio_callback callback;

	(void)haptics_init();
	(void)gpio_pin_configure_dt(&button, GPIO_INPUT);

	if (use_receiver_address() < 0 || bt_enable(NULL) != 0) {
		sys_reboot(SYS_REBOOT_COLD);
	}

	gpio_init_callback(&callback, on_button, BIT(button.pin));
	(void)gpio_add_callback_dt(&button, &callback);
	(void)gpio_pin_interrupt_configure_dt(&button, GPIO_INT_EDGE_BOTH);

	haptics_play(HAPTIC_READY);
	enter_standby();
	/* The button that woke it up counts as a press */
	k_work_reschedule(&debounce_work, DEBOUNCE);
	return 0;
}
