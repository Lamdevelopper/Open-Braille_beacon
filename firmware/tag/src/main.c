/* SPDX-License-Identifier: GPL-3.0-or-later
 * Open Braille Beacon wall tag.
 *
 * IDLE   one short advertisement every 2 s.
 * FAST   four per second while a receiver is guiding someone to this tag.
 * SETUP  connectable for 5 minutes after a magnet was held for 3 s.
 */
#include <zephyr/bluetooth/bluetooth.h>
#include <zephyr/bluetooth/conn.h>
#include <zephyr/drivers/adc.h>
#include <zephyr/drivers/gpio.h>
#include <zephyr/drivers/watchdog.h>
#include <zephyr/kernel.h>
#include <zephyr/sys/reboot.h>

#include "config.h"
#include "obb_protocol.h"
#include "setup_service.h"

#if defined(CONFIG_BOOTLOADER_MCUBOOT)
#include <zephyr/dfu/mcuboot.h>
#endif

#define FAST_INTERVAL_MS  250
#define FAST_TIME         K_SECONDS(10)
#define SETUP_INTERVAL_MS 150
#define SETUP_TIME        K_MINUTES(5)
#define MAGNET_HOLD       K_SECONDS(3)
#define BATTERY_PERIOD    K_HOURS(6)
#define LOW_BATTERY_MV    2200 /* two AAA cells at 1.1 V */
#define CONFIRM_DELAY     K_SECONDS(15)
#define WATCHDOG_MS       60000
#define WATCHDOG_FEED     K_SECONDS(20)

enum mode {
	MODE_IDLE,
	MODE_FAST,
	MODE_SETUP,
};

static const struct gpio_dt_spec led = GPIO_DT_SPEC_GET(DT_ALIAS(led0), gpios);
static const struct gpio_dt_spec magnet = GPIO_DT_SPEC_GET(DT_ALIAS(magnet), gpios);
static const struct adc_dt_spec battery = ADC_DT_SPEC_GET(DT_PATH(zephyr_user));
static const struct device *const watchdog = DEVICE_DT_GET(DT_ALIAS(watchdog0));

static struct bt_le_ext_adv *adv;
static enum mode mode;
static bool connected;
static uint16_t battery_mv;
static uint8_t blinks;

/* Everything below runs on the system work queue, so no locking is needed. */
static void advertise(struct k_work *work);
static void fast_requested(struct k_work *work);
static void fast_expired(struct k_work *work);
static void setup_expired(struct k_work *work);
static void magnet_held(struct k_work *work);
static void blink(struct k_work *work);
static void measure_battery(struct k_work *work);
static void confirm_image(struct k_work *work);
static void feed_watchdog(struct k_work *work);

static K_WORK_DEFINE(advertise_work, advertise);
static K_WORK_DEFINE(fast_work, fast_requested);
static K_WORK_DELAYABLE_DEFINE(fast_timeout, fast_expired);
static K_WORK_DELAYABLE_DEFINE(setup_timeout, setup_expired);
static K_WORK_DELAYABLE_DEFINE(magnet_work, magnet_held);
static K_WORK_DELAYABLE_DEFINE(blink_work, blink);
static K_WORK_DELAYABLE_DEFINE(battery_work, measure_battery);
static K_WORK_DELAYABLE_DEFINE(confirm_work, confirm_image);
static K_WORK_DELAYABLE_DEFINE(watchdog_work, feed_watchdog);

static void set_mode(enum mode next)
{
	mode = next;
	k_work_submit(&advertise_work);
}

static uint32_t interval_ms(void)
{
	switch (mode) {
	case MODE_SETUP:
		return SETUP_INTERVAL_MS;
	case MODE_FAST:
		return MIN(FAST_INTERVAL_MS, tag_config.interval_ms);
	default:
		return tag_config.interval_ms;
	}
}

/* Restart advertising with the data and speed of the current mode. */
static void advertise(struct k_work *work)
{
	uint32_t units = interval_ms() * 8 / 5; /* 0.625 ms */
	struct bt_le_adv_param param = BT_LE_ADV_PARAM_INIT(
		BT_LE_ADV_OPT_USE_IDENTITY |
			(mode == MODE_SETUP ? BT_LE_ADV_OPT_CONN
					    : BT_LE_ADV_OPT_SCANNABLE | BT_LE_ADV_OPT_NOTIFY_SCAN_REQ),
		units, units + 16, NULL);
	struct obb_beacon beacon = {
		.flags = (mode == MODE_SETUP ? OBB_FLAG_SETUP : 0) |
			 (mode == MODE_FAST ? OBB_FLAG_FAST : 0) |
			 (battery_mv != 0 && battery_mv < LOW_BATTERY_MV ? OBB_FLAG_LOW_BATTERY : 0),
		.type = tag_config.type,
		.tag_id = tag_config.tag_id,
		.site = tag_config.site,
		.zone = tag_config.zone,
		.pair = tag_config.pair,
		.battery_mv = battery_mv,
		.rssi_1m = tag_config.rssi_1m,
	};
	uint8_t service[OBB_SERVICE_LEN];
	const struct bt_data ad[] = {
		BT_DATA_BYTES(BT_DATA_FLAGS, BT_LE_AD_GENERAL | BT_LE_AD_NO_BREDR),
		BT_DATA(BT_DATA_SVC_DATA128, service, sizeof(service)),
	};
	const struct bt_data sd[] = {
		BT_DATA(BT_DATA_NAME_COMPLETE, CONFIG_BT_DEVICE_NAME,
			sizeof(CONFIG_BT_DEVICE_NAME) - 1),
	};
	int err;

	if (connected) {
		return; /* restarted when the phone disconnects */
	}
	obb_encode(&beacon, service);

	(void)bt_le_ext_adv_stop(adv);
	err = bt_le_ext_adv_update_param(adv, &param);
	if (!err) {
		err = bt_le_ext_adv_set_data(adv, ad, ARRAY_SIZE(ad), sd, ARRAY_SIZE(sd));
	}
	if (!err) {
		err = bt_le_ext_adv_start(adv, BT_LE_EXT_ADV_START_DEFAULT);
	}
	if (err) {
		/* A silent tag is useless: start over */
		sys_reboot(SYS_REBOOT_COLD);
	}
}

static void fast_requested(struct k_work *work)
{
	if (mode == MODE_SETUP) {
		return;
	}
	k_work_reschedule(&fast_timeout, FAST_TIME);
	if (mode == MODE_IDLE) {
		set_mode(MODE_FAST);
	}
}

static void fast_expired(struct k_work *work)
{
	if (mode == MODE_FAST) {
		set_mode(MODE_IDLE);
	}
}

/* Bluetooth thread: hand over to the work queue */
static void on_scanned(struct bt_le_ext_adv *set, struct bt_le_ext_adv_scanned_info *info)
{
	const uint8_t *a = info->addr->a.val;

	if (a[5] == OBB_RECEIVER_ADDR_2 && a[4] == OBB_RECEIVER_ADDR_1 &&
	    a[3] == OBB_RECEIVER_ADDR_0) {
		k_work_submit(&fast_work);
	}
}

static const struct bt_le_ext_adv_cb adv_callbacks = {
	.scanned = on_scanned,
};

/* --- Setup mode ----------------------------------------------------------- */

static void blink(struct k_work *work)
{
	bool on = gpio_pin_get_dt(&led) > 0;

	if (on) {
		gpio_pin_set_dt(&led, 0);
		if (blinks > 0) {
			blinks--;
		}
	} else if (blinks > 0 || mode == MODE_SETUP) {
		gpio_pin_set_dt(&led, 1);
	} else {
		return;
	}
	k_work_reschedule(&blink_work, on ? K_MSEC(blinks > 0 ? 150 : 900) : K_MSEC(30));
}

static void magnet_held(struct k_work *work)
{
	if (gpio_pin_get_dt(&magnet) <= 0 || mode == MODE_SETUP) {
		return;
	}
	blinks = 5;
	k_work_reschedule(&blink_work, K_NO_WAIT);
	k_work_reschedule(&setup_timeout, SETUP_TIME);
	set_mode(MODE_SETUP);
}

static void on_magnet(const struct device *port, struct gpio_callback *cb, uint32_t pins)
{
	k_work_reschedule(&magnet_work, MAGNET_HOLD);
}

static void disconnect(struct bt_conn *conn, void *data)
{
	(void)bt_conn_disconnect(conn, BT_HCI_ERR_REMOTE_USER_TERM_CONN);
}

static void setup_expired(struct k_work *work)
{
	bt_conn_foreach(BT_CONN_TYPE_LE, disconnect, NULL);
	set_mode(MODE_IDLE);
}

void tag_leave_setup(void)
{
	/* Leave time for the error reply to reach the phone */
	k_work_reschedule(&setup_timeout, K_MSEC(500));
}

void tag_config_changed(void)
{
	blinks = 2;
	k_work_reschedule(&blink_work, K_NO_WAIT);
}

uint16_t tag_battery_mv(void)
{
	return battery_mv;
}

static void on_connected(struct bt_conn *conn, uint8_t err)
{
	if (!err) {
		connected = true;
		setup_service_reset();
	}
}

static void on_recycled(void)
{
	connected = false;
	k_work_submit(&advertise_work);
}

BT_CONN_CB_DEFINE(conn_callbacks) = {
	.connected = on_connected,
	.recycled = on_recycled,
};

/* --- Housekeeping --------------------------------------------------------- */

static void measure_battery(struct k_work *work)
{
	int16_t raw = 0;
	int32_t mv;
	struct adc_sequence sequence = {
		.buffer = &raw,
		.buffer_size = sizeof(raw),
	};

	if (adc_sequence_init_dt(&battery, &sequence) == 0 && adc_read_dt(&battery, &sequence) == 0) {
		mv = MAX(raw, 0);
		if (adc_raw_to_millivolts_dt(&battery, &mv) == 0) {
			battery_mv = mv;
			k_work_submit(&advertise_work);
		}
	}
	k_work_reschedule(&battery_work, BATTERY_PERIOD);
}

/* A new firmware that got this far works. Until then MCUboot would roll back. */
static void confirm_image(struct k_work *work)
{
#if defined(CONFIG_BOOTLOADER_MCUBOOT)
	if (!boot_is_img_confirmed()) {
		(void)boot_write_img_confirmed();
	}
#endif
}

static void feed_watchdog(struct k_work *work)
{
	(void)wdt_feed(watchdog, 0);
	k_work_reschedule(&watchdog_work, WATCHDOG_FEED);
}

static void start_watchdog(void)
{
	const struct wdt_timeout_cfg timeout = {
		.window.max = WATCHDOG_MS,
		.flags = WDT_FLAG_RESET_SOC,
	};

	if (device_is_ready(watchdog) && wdt_install_timeout(watchdog, &timeout) == 0 &&
	    wdt_setup(watchdog, WDT_OPT_PAUSE_HALTED_BY_DBG) == 0) {
		k_work_reschedule(&watchdog_work, WATCHDOG_FEED);
	}
}

int main(void)
{
	static struct gpio_callback magnet_callback;
	const struct bt_le_adv_param initial = BT_LE_ADV_PARAM_INIT(
		BT_LE_ADV_OPT_USE_IDENTITY | BT_LE_ADV_OPT_SCANNABLE | BT_LE_ADV_OPT_NOTIFY_SCAN_REQ,
		BT_GAP_ADV_SLOW_INT_MIN, BT_GAP_ADV_SLOW_INT_MAX, NULL);

	start_watchdog();
	(void)gpio_pin_configure_dt(&led, GPIO_OUTPUT_INACTIVE);
	(void)gpio_pin_configure_dt(&magnet, GPIO_INPUT);
	(void)config_init();

	if (bt_enable(NULL) != 0 || bt_le_ext_adv_create(&initial, &adv_callbacks, &adv) != 0) {
		sys_reboot(SYS_REBOOT_COLD);
	}
	setup_service_init();

	/* Two blinks: the tag is alive */
	blinks = 2;
	k_work_reschedule(&blink_work, K_NO_WAIT);

	k_work_submit(&advertise_work);
	if (adc_is_ready_dt(&battery) && adc_channel_setup_dt(&battery) == 0) {
		k_work_reschedule(&battery_work, K_SECONDS(1));
	}
	k_work_reschedule(&confirm_work, CONFIRM_DELAY);

	gpio_init_callback(&magnet_callback, on_magnet, BIT(magnet.pin));
	(void)gpio_add_callback_dt(&magnet, &magnet_callback);
	(void)gpio_pin_interrupt_configure_dt(&magnet, GPIO_INT_EDGE_TO_ACTIVE);
	/* Magnet already there at power-up */
	k_work_reschedule(&magnet_work, MAGNET_HOLD);
	return 0;
}
