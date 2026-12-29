/* SPDX-License-Identifier: GPL-3.0-or-later
 * Open Braille Beacon advertising format, protocol v0.1.
 * Byte layout: protocol/protocol-v0.1.md
 */
#ifndef OBB_PROTOCOL_H_
#define OBB_PROTOCOL_H_

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <string.h>

/* f33dXXXX-eeb9-4cb9-bb1c-de5a5b42899e, little endian as sent over the air */
#define OBB_UUID_BYTES(id)                                                                         \
	0x9e, 0x89, 0x42, 0x5b, 0x5a, 0xde, 0x1c, 0xbb, 0xb9, 0x4c, 0xb9, 0xee, (id) & 0xff,       \
		((id) >> 8) & 0xff, 0x3d, 0xf3

#define OBB_ID_BEACON 0x5e3a /* advertising service data */
#define OBB_ID_SETUP  0x5e3b /* setup service */
#define OBB_ID_CONFIG 0x5e3c
#define OBB_ID_PIN    0x5e3d
#define OBB_ID_INFO   0x5e3e

#define OBB_VERSION     1
#define OBB_PAYLOAD_LEN 10
#define OBB_SERVICE_LEN (16 + OBB_PAYLOAD_LEN)

#define OBB_FLAG_LOW_BATTERY 0x01
#define OBB_FLAG_SETUP       0x02
#define OBB_FLAG_FAST        0x04

/* Receivers use a static random address that starts CB:0B:B0. A tag that is
 * scanned from such an address speeds up its advertising for a moment.
 */
#define OBB_RECEIVER_ADDR_2 0xcb
#define OBB_RECEIVER_ADDR_1 0x0b
#define OBB_RECEIVER_ADDR_0 0xb0

enum obb_type {
	OBB_BRAILLE_SIGN = 1,
	OBB_EXIT,
	OBB_DOOR,
	OBB_STAIRS,
	OBB_ELEVATOR,
	OBB_INFO_POINT,
	OBB_DOOR_LEFT,
	OBB_DOOR_RIGHT,
	OBB_STAIRS_LEFT,
	OBB_STAIRS_RIGHT,
	OBB_TYPE_LAST = OBB_STAIRS_RIGHT,
};

struct obb_beacon {
	uint8_t flags;
	uint8_t type;
	uint16_t tag_id;
	uint16_t site;
	uint8_t zone;
	uint8_t pair;
	uint16_t battery_mv;
	int8_t rssi_1m; /* measured RSSI at 1 m in dBm, 0 = not calibrated */
};

static const uint8_t obb_beacon_uuid[16] = {OBB_UUID_BYTES(OBB_ID_BEACON)};

static inline void obb_encode(const struct obb_beacon *b, uint8_t out[OBB_SERVICE_LEN])
{
	uint8_t *p = out + 16;
	uint16_t battery = (b->battery_mv + 10) / 20;

	memcpy(out, obb_beacon_uuid, 16);
	p[0] = (OBB_VERSION << 4) | (b->flags & 0x0f);
	p[1] = b->type;
	p[2] = b->tag_id & 0xff;
	p[3] = b->tag_id >> 8;
	p[4] = b->site & 0xff;
	p[5] = b->site >> 8;
	p[6] = b->zone;
	p[7] = b->pair;
	p[8] = battery > 255 ? 255 : battery;
	p[9] = (uint8_t)b->rssi_1m;
}

/* Returns false unless the data is an Open Braille Beacon this version reads. */
static inline bool obb_decode(const uint8_t *data, size_t len, struct obb_beacon *b)
{
	const uint8_t *p = data + 16;

	if (len < OBB_SERVICE_LEN || memcmp(data, obb_beacon_uuid, 16) != 0 ||
	    (p[0] >> 4) != OBB_VERSION || p[1] < OBB_BRAILLE_SIGN || p[1] > OBB_TYPE_LAST) {
		return false;
	}
	b->flags = p[0] & 0x0f;
	b->type = p[1];
	b->tag_id = p[2] | (p[3] << 8);
	b->site = p[4] | (p[5] << 8);
	b->zone = p[6];
	b->pair = p[7];
	b->battery_mv = p[8] * 20;
	b->rssi_1m = (int8_t)p[9];
	return true;
}

#endif /* OBB_PROTOCOL_H_ */
