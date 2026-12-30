# Motion

What moves on the site, why, and what was left still. Curves: `--ease-out: cubic-bezier(.23, 1, .32, 1)`, `--ease-in-out: cubic-bezier(.77, 0, .175, 1)`. With reduced motion, movement stops or becomes a fade, and the 3D scene shows the device already open.

| # | Where | Purpose | Frequency | Motion |
| --- | --- | --- | --- | --- |
| 1 | 3D scene, `home.js` | Explanation | First visit | 40 rendered frames. The scroll position is the timeline, followed with a factor of 0.2 per frame. The text of the part in view opens in 320 ms |
| 2 | Vibration demo, `home.js` | Explanation | First visit | Each pulse shakes the photo ±2 px and sends one ring, at the firmware's timing. While walking, every pulse leaves a bar on the recorder |
| 3 | Concept and design, `home.js` | Explanation, direct manipulation | First visit | The bar follows the pointer 1:1. It moves by itself once, for 1.8 s, to show that it can be dragged |
| 4 | Four steps, `styles.css` | Explanation | First visit | Each drawing acts out its step once, in under 3 s |
| 5 | Building, `planner.js` | State indication | Occasional | New floors come down in 420 ms with `--ease-out`. Dragging turns it and keeps the speed on release |
| 6 | Turning views, `hardware.js` | Direct manipulation | Occasional | 1:1 with the pointer, decay 0.996 per ms, and one slow turn on arrival |
| 7 | Entrances, `styles.css` | Orientation while reading | First visit | 28 px and a fade, 750 ms, 70 ms apart. Photos open from the top in 950 ms. Once per block |
| 8 | Buttons and menu, `styles.css` | Feedback, spatial consistency | Occasional | `scale(.97)` in 140 ms. The menu comes down 8 px in 200 ms and leaves in 140 ms |

Left still on purpose:

- Numbers of the planner and the battery estimate. People read and compare them while they change the inputs.
- Ticks of the shopping list. They are pressed many times in a row.
- Text of the build guide. It is read with tools in hand.
- Anything that repeats forever. Every animation ends by itself or has a stop button.
