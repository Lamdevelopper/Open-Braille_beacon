/* SPDX-License-Identifier: GPL-3.0-or-later */
#ifndef SETUP_SERVICE_H_
#define SETUP_SERVICE_H_

/* Called on every new connection: forgets the PIN of the previous one. */
void setup_service_reset(void);
void setup_service_init(void);

/* Implemented in main.c */
void tag_config_changed(void);
void tag_leave_setup(void);
uint16_t tag_battery_mv(void);

#endif /* SETUP_SERVICE_H_ */
