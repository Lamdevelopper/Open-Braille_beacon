/* SPDX-License-Identifier: GPL-3.0-or-later
 * Signal strength to approximate proximity. No Bluetooth or hardware here, so
 * it can be tested on its own. These are zones, never distances.
 */
#ifndef GUIDE_H_
#define GUIDE_H_

#include <stdint.h>

enum guide_zone {
	ZONE_LOST, /* no signal: the receiver must not pretend to know */
	ZONE_FAR,
	ZONE_MEDIUM,
	ZONE_NEAR,
	ZONE_ARRIVED,
};

/* Tune these in a real corridor. Loss = RSSI at 1 m minus the measured RSSI. */
#define GUIDE_DEFAULT_RSSI_1M (-62)
#define GUIDE_LOSS_ARRIVED    2
#define GUIDE_LOSS_NEAR       12
#define GUIDE_LOSS_MEDIUM     22
#define GUIDE_HYSTERESIS      4
#define GUIDE_TIME_MS         1000 /* smoothing time */
#define GUIDE_LOST_MS         7000 /* three missed idle advertisements */

struct guide {
	enum guide_zone zone;
	int32_t level;    /* smoothed RSSI in 1/256 dBm */
	int64_t heard_ms; /* last packet, or the start of guidance */
	int8_t rssi_1m;
};

void guide_start(struct guide *g, int8_t rssi_1m, int64_t now_ms);
enum guide_zone guide_packet(struct guide *g, int8_t rssi, int64_t now_ms);
enum guide_zone guide_tick(struct guide *g, int64_t now_ms);

#endif /* GUIDE_H_ */
