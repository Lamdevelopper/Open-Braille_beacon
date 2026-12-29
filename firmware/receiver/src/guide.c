/* SPDX-License-Identifier: GPL-3.0-or-later */
#include "guide.h"

void guide_start(struct guide *g, int8_t rssi_1m, int64_t now_ms)
{
	g->zone = ZONE_LOST;
	g->level = 0;
	g->heard_ms = now_ms;
	g->rssi_1m = rssi_1m != 0 ? rssi_1m : GUIDE_DEFAULT_RSSI_1M;
}

static enum guide_zone zone_for(int32_t loss)
{
	if (loss <= GUIDE_LOSS_ARRIVED) {
		return ZONE_ARRIVED;
	}
	if (loss <= GUIDE_LOSS_NEAR) {
		return ZONE_NEAR;
	}
	return loss <= GUIDE_LOSS_MEDIUM ? ZONE_MEDIUM : ZONE_FAR;
}

enum guide_zone guide_packet(struct guide *g, int8_t rssi, int64_t now_ms)
{
	int32_t sample = rssi * 256;
	int32_t loss;
	enum guide_zone next;

	if (g->zone == ZONE_LOST) {
		g->level = sample;
	} else {
		/* Weight by elapsed time, so the filter feels the same at 2 s and
		 * at 250 ms: weight = dt / (dt + T)
		 */
		int32_t dt = (int32_t)(now_ms - g->heard_ms);

		if (dt < 1) {
			dt = 1;
		}
		g->level += (int32_t)((int64_t)(sample - g->level) * dt / (dt + GUIDE_TIME_MS));
	}
	g->heard_ms = now_ms;

	loss = g->rssi_1m - g->level / 256;
	next = zone_for(loss);
	/* Moving away needs a clearer change than getting closer */
	if (g->zone != ZONE_LOST && next < g->zone) {
		next = zone_for(loss - GUIDE_HYSTERESIS);
		if (next > g->zone) {
			next = g->zone;
		}
	}
	g->zone = next;
	return g->zone;
}

enum guide_zone guide_tick(struct guide *g, int64_t now_ms)
{
	if (now_ms - g->heard_ms > GUIDE_LOST_MS) {
		g->zone = ZONE_LOST;
	}
	return g->zone;
}
