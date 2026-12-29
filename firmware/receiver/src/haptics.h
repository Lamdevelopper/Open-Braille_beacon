/* SPDX-License-Identifier: GPL-3.0-or-later
 * Vibration patterns. Written as text: '.' short, '-' long, ' ' pause.
 */
#ifndef HAPTICS_H_
#define HAPTICS_H_

#include <stdbool.h>

int haptics_init(void);
/* Replaces whatever is playing. The string must stay valid. */
void haptics_play(const char *pattern);
void haptics_stop(void);
bool haptics_busy(void);

/* Each kind of place has its own rhythm, so it is known without sound */
const char *haptics_for_type(unsigned int type);

#define HAPTIC_READY     "."
#define HAPTIC_SCANNING  "."
#define HAPTIC_NOTHING   "- - -"
#define HAPTIC_CONFIRMED ".. ."
#define HAPTIC_CANCELLED "-"
#define HAPTIC_BEAT      "."
#define HAPTIC_ARRIVED   "... ... ..."
#define HAPTIC_LOST      "--"
#define HAPTIC_CHARGE_ME "- . -"
#define HAPTIC_UPDATE    "- - - -"

#endif /* HAPTICS_H_ */
