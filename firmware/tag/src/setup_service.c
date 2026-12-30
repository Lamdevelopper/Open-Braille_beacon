/* SPDX-License-Identifier: GPL-3.0-or-later
 * Bluetooth service used by site/setup.html. Reachable only in setup mode.
 */
#include <app_version.h>
#include <zephyr/bluetooth/bluetooth.h>
#include <zephyr/bluetooth/gatt.h>
#include <zephyr/sys/byteorder.h>

#if defined(CONFIG_MCUMGR)
#include <zephyr/mgmt/mcumgr/mgmt/callbacks.h>
#include <zephyr/mgmt/mcumgr/mgmt/mgmt_defines.h>
/* needs callbacks.h first */
#include <zephyr/mgmt/mcumgr/grp/img_mgmt/img_mgmt_callbacks.h>
#endif

#include "config.h"
#include "obb_protocol.h"
#include "setup_service.h"

#define PIN_TRIES 5
#define PIN_UNLOCK 0
#define PIN_CHANGE 1

static const struct bt_uuid_128 setup_uuid = BT_UUID_INIT_128(OBB_UUID_BYTES(OBB_ID_SETUP));
static const struct bt_uuid_128 config_uuid = BT_UUID_INIT_128(OBB_UUID_BYTES(OBB_ID_CONFIG));
static const struct bt_uuid_128 pin_uuid = BT_UUID_INIT_128(OBB_UUID_BYTES(OBB_ID_PIN));
static const struct bt_uuid_128 info_uuid = BT_UUID_INIT_128(OBB_UUID_BYTES(OBB_ID_INFO));

static bool unlocked;
static uint8_t wrong_pins; /* since power-up, so reconnecting does not help */

static bool allowed(void)
{
	return unlocked || !pin_is_set();
}

static ssize_t read_config(struct bt_conn *conn, const struct bt_gatt_attr *attr, void *buf,
			   uint16_t len, uint16_t offset)
{
	return bt_gatt_attr_read(conn, attr, buf, len, offset, &tag_config, sizeof(tag_config));
}

static ssize_t write_config(struct bt_conn *conn, const struct bt_gatt_attr *attr, const void *buf,
			    uint16_t len, uint16_t offset, uint8_t flags)
{
	const struct tag_config *c = buf;

	if (offset != 0 || len != sizeof(*c)) {
		return BT_GATT_ERR(BT_ATT_ERR_INVALID_ATTRIBUTE_LEN);
	}
	if (!allowed()) {
		return BT_GATT_ERR(BT_ATT_ERR_AUTHORIZATION);
	}
	if (!config_valid(c)) {
		return BT_GATT_ERR(BT_ATT_ERR_VALUE_NOT_ALLOWED);
	}
	if (config_save(c) != 0) {
		return BT_GATT_ERR(BT_ATT_ERR_UNLIKELY);
	}
	tag_config_changed();
	return len;
}

static ssize_t write_pin(struct bt_conn *conn, const struct bt_gatt_attr *attr, const void *buf,
			 uint16_t len, uint16_t offset, uint8_t flags)
{
	const uint8_t *data = buf;
	uint32_t pin;

	if (offset != 0 || len != 5) {
		return BT_GATT_ERR(BT_ATT_ERR_INVALID_ATTRIBUTE_LEN);
	}
	pin = sys_get_le32(&data[1]);

	if (data[0] == PIN_UNLOCK) {
		if (wrong_pins >= PIN_TRIES || !pin_matches(pin)) {
			if (wrong_pins < PIN_TRIES) {
				wrong_pins++;
			}
			if (wrong_pins >= PIN_TRIES) {
				tag_leave_setup();
			}
			return BT_GATT_ERR(BT_ATT_ERR_AUTHORIZATION);
		}
		wrong_pins = 0;
		unlocked = true;
		return len;
	}
	if (data[0] != PIN_CHANGE) {
		return BT_GATT_ERR(BT_ATT_ERR_VALUE_NOT_ALLOWED);
	}
	if (!allowed()) {
		return BT_GATT_ERR(BT_ATT_ERR_AUTHORIZATION);
	}
	return pin_save(pin) == 0 ? len : BT_GATT_ERR(BT_ATT_ERR_UNLIKELY);
}

/* version major, minor, patch, PIN set, battery in mV */
static ssize_t read_info(struct bt_conn *conn, const struct bt_gatt_attr *attr, void *buf,
			 uint16_t len, uint16_t offset)
{
	uint8_t info[6] = {APP_VERSION_MAJOR, APP_VERSION_MINOR, APP_PATCHLEVEL, pin_is_set()};

	sys_put_le16(tag_battery_mv(), &info[4]);
	return bt_gatt_attr_read(conn, attr, buf, len, offset, info, sizeof(info));
}

BT_GATT_SERVICE_DEFINE(setup_service, BT_GATT_PRIMARY_SERVICE(&setup_uuid),
	BT_GATT_CHARACTERISTIC(&config_uuid.uuid, BT_GATT_CHRC_READ | BT_GATT_CHRC_WRITE,
			       BT_GATT_PERM_READ | BT_GATT_PERM_WRITE, read_config, write_config,
			       NULL),
	BT_GATT_CHARACTERISTIC(&pin_uuid.uuid, BT_GATT_CHRC_WRITE, BT_GATT_PERM_WRITE, NULL,
			       write_pin, NULL),
	BT_GATT_CHARACTERISTIC(&info_uuid.uuid, BT_GATT_CHRC_READ, BT_GATT_PERM_READ, read_info,
			       NULL, NULL));

#if defined(CONFIG_MCUMGR)
/* With a PIN set, firmware uploads need it too */
static enum mgmt_cb_return on_upload(uint32_t event, enum mgmt_cb_return prev_status, int32_t *rc,
				     uint16_t *group, bool *abort_more, void *data,
				     size_t data_size)
{
	if (allowed()) {
		return MGMT_CB_OK;
	}
	*rc = MGMT_ERR_EACCESSDENIED;
	return MGMT_CB_ERROR_RC;
}

static struct mgmt_callback upload_callback = {
	.callback = on_upload,
	.event_id = MGMT_EVT_OP_IMG_MGMT_DFU_CHUNK,
};
#endif /* CONFIG_MCUMGR */

void setup_service_reset(void)
{
	unlocked = false;
}

void setup_service_init(void)
{
#if defined(CONFIG_MCUMGR)
	mgmt_callback_register(&upload_callback);
#endif
}
