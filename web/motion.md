# Motion

What moves on the site, why, and what was left still. Tokens: `--ease-out: cubic-bezier(.23, 1, .32, 1)`. With reduced motion, movement becomes a fade or stops.

| # | Where | Before | Purpose | Frequency | Motion |
| --- | --- | --- | --- | --- | --- |
| 1 | Vibration demo, `home.js` | Two static lines of text | Explanation | First visit | The clip shakes ±2.5 px and the ring fades with each pulse, at the firmware's timing. Reduced motion: only the ring |
| 2 | 3D viewer, `home.js` | Flat concept images | Explanation, direct manipulation | First visit | Turning follows the pointer 1:1 and keeps its speed on release, with decay 0.996 per ms. Any input interrupts it |
| 3 | Take apart slider, `home.js` | Did not exist | Explanation | First visit | Follows the slider with a 70 ms time constant. It returns to the front view first, by the short way |
| 4 | Buttons, `styles.css` | No answer to a press | Feedback | Occasional | `scale(.97)`, 140 ms, `--ease-out` |
| 5 | Mobile menu, `styles.css` | Appeared at once | Spatial consistency | Occasional | From the menu button: `scale(.97)` and fade, 180 ms in, 140 ms out |
| 6 | Questions, `styles.css` | Snapped open | Preventing a jarring change | Occasional | Height 220 ms with `--ease-out`, fade 160 ms |

Left still on purpose:

- Sections appearing on scroll. They delay reading on every visit and explain nothing.
- Numbers of the planner and battery estimate. People read and compare them while they change the inputs.
- Ticks of the shopping list. They are pressed many times in a row.
- Header links, and moves between pages. Too frequent.
- The main image. A moving background competes with the title.
