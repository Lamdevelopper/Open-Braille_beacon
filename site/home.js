// Home page: vibration demo and the 3D viewer made of rendered frames.
const calm = matchMedia("(prefers-reduced-motion: reduce)");

// --- Vibrations. Timing copied from firmware/receiver/src/haptics.c ---
const SHORT = 90, LONG = 350, GAP = 130, PAUSE = 350;
const WALK = [[".", 2200], [".", 1000], [".", 450], ["... ... ...", 2600]];

const device = document.getElementById("try-device");
const ring = document.querySelector(".ring");
let run = 0;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

function pulse(ms) {
  ring.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: ms + 160, easing: "ease-out" });
  if (calm.matches) return;
  const steps = Math.round(ms / 22);
  const shake = Array.from({ length: steps + 1 }, (_, i) => ({ transform: `translateX(${i % steps ? (i % 2 ? 2.5 : -2.5) : 0}px)` }));
  device.animate(shake, { duration: ms, easing: "linear" });
}

function phone(pattern) {
  const times = [];
  for (const mark of pattern) {
    if (mark === " ") times[times.length - 1] += PAUSE;
    else times.push(mark === "-" ? LONG : SHORT, GAP);
  }
  // Only Android browsers vibrate; elsewhere this does nothing
  navigator.vibrate?.(times);
}

async function play(pattern, id, dots = []) {
  phone(pattern);
  let i = 0;
  for (const mark of pattern) {
    if (id !== run) break;
    if (mark === " ") { await wait(PAUSE); continue; }
    const ms = mark === "-" ? LONG : SHORT;
    const dot = dots[i++];
    dot?.classList.add("on");
    pulse(ms);
    await wait(ms);
    dot?.classList.remove("on");
    await wait(GAP);
  }
}

const walk = document.getElementById("walk");
const zone = document.getElementById("walk-zone");
const playButton = document.getElementById("walk-play");
const zones = walk.dataset.zones.split("|");
const startLabel = playButton.textContent;

function stop() {
  run++;
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(0);
  playButton.textContent = startLabel;
}

for (const button of document.querySelectorAll("[data-pattern]")) {
  const { pattern } = button.dataset;
  const beats = button.querySelector(".beats");
  for (const mark of pattern) beats.append(Object.assign(document.createElement("i"), { className: mark === "-" ? "long" : "" }));
  button.addEventListener("click", () => {
    stop();
    play(pattern, run, beats.children);
  });
}

const showZone = () => {
  zone.textContent = zones[walk.value];
  walk.setAttribute("aria-valuetext", zones[walk.value]);
};
showZone();

async function walkLoop() {
  const id = ++run;
  playButton.textContent = playButton.dataset.stop;
  while (id === run) {
    const [pattern, every] = WALK[walk.value];
    const began = performance.now();
    await play(pattern, id);
    // Short waits, so that moving the slider changes the rhythm at once
    while (id === run && performance.now() - began < Math.min(every, WALK[walk.value][1])) await wait(30);
  }
}

playButton.addEventListener("click", () => (playButton.textContent === startLabel ? walkLoop() : stop()));
walk.addEventListener("input", showZone);
document.addEventListener("visibilitychange", () => document.hidden && stop());

// --- Viewer ---
const viewer = document.querySelector("[data-viewer]");
const stage = viewer.querySelector(".stage");
const canvas = viewer.querySelector("canvas");
const context = canvas.getContext("2d");
const turnInput = viewer.querySelector("[data-turn]");
const openInput = viewer.querySelector("[data-open]");
const TURN = 36, OPEN = 24;
const sets = {};
let current = "receiver";
let turn = 0; // frame, with decimals
let speed = 0; // frames per ms, after a flick
let open = 0, openTarget = 0; // 0 to 1
let ticking = false, last = 0, held = false;

const mod = (n) => ((n % TURN) + TURN) % TURN;

function load(name) {
  if (sets[name]) return;
  const frame = (kind, i) => {
    const image = new Image();
    image.onload = () => name === current && draw();
    image.src = `${viewer.dataset.base}${name}/${kind}-${String(i).padStart(2, "0")}.webp`;
    return image;
  };
  sets[name] = {
    turn: Array.from({ length: TURN }, (_, i) => frame("turn", i)),
    open: Array.from({ length: OPEN }, (_, i) => frame("open", i)),
  };
}

function draw() {
  const set = sets[current];
  if (!set) return;
  const image = open > 0.001 ? set.open[Math.round(open * (OPEN - 1))] : set.turn[Math.round(turn) % TURN];
  if (!image.complete || !image.naturalWidth) return;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
}

// One loop moves everything toward its target from where it is now, so any input can interrupt it
function tick(now) {
  const dt = Math.min(now - last, 50);
  last = now;
  const follow = calm.matches ? 1 : 1 - Math.exp(-dt / 70);
  let moving = false;

  if (openTarget > 0 && open < 0.001 && Math.round(turn) % TURN !== 0) {
    // The parts come apart from the front view: go there first, by the short way
    const left = turn > TURN / 2 ? TURN - turn : -turn;
    turn = Math.abs(left) < 0.6 ? 0 : mod(turn + left * (calm.matches ? 1 : 1 - Math.exp(-dt / 55)));
    speed = 0;
    moving = true;
  } else if (Math.abs(openTarget - open) > 0.002) {
    open += (openTarget - open) * follow;
    moving = true;
  } else {
    open = openTarget;
    if (!held && Math.abs(speed) > 0.002) {
      turn = mod(turn + speed * dt);
      speed *= Math.pow(0.996, dt);
      moving = true;
    }
  }
  turnInput.value = Math.round(turn) % TURN;
  draw();
  ticking = moving;
  if (moving) requestAnimationFrame(tick);
}

function wake() {
  if (ticking) return;
  ticking = true;
  last = performance.now();
  requestAnimationFrame(tick);
}

const setOpen = (value) => {
  openTarget = value;
  openInput.value = Math.round(value * 100);
  wake();
};

let grab = null;
stage.addEventListener("pointerdown", (event) => {
  if (grab || event.button) return;
  stage.setPointerCapture(event.pointerId);
  grab = { id: event.pointerId, x: event.clientX, turn, trail: [[event.timeStamp, event.clientX]] };
  held = true;
  speed = 0;
});
stage.addEventListener("pointermove", (event) => {
  if (event.pointerId !== grab?.id) return;
  const moved = event.clientX - grab.x;
  if (openTarget > 0 && Math.abs(moved) > 8) {
    setOpen(0);
    grab.x = event.clientX;
    grab.turn = 0;
  }
  if (open > 0.001) return;
  // Dragging across the stage is one full turn
  turn = mod(grab.turn + ((event.clientX - grab.x) / stage.clientWidth) * TURN);
  grab.trail.push([event.timeStamp, event.clientX]);
  if (grab.trail.length > 6) grab.trail.shift();
  wake();
});
const release = (event) => {
  if (event.pointerId !== grab?.id) return;
  const [t0, x0] = grab.trail[0];
  const [t1, x1] = grab.trail.at(-1);
  if (!calm.matches && event.timeStamp - t1 < 60 && t1 > t0) speed = ((x1 - x0) / (t1 - t0) / stage.clientWidth) * TURN;
  grab = null;
  held = false;
  wake();
};
stage.addEventListener("pointerup", release);
stage.addEventListener("pointercancel", release);

turnInput.addEventListener("input", () => {
  if (openTarget > 0) { setOpen(0); open = 0; }
  speed = 0;
  turn = Number(turnInput.value);
  turnInput.setAttribute("aria-valuetext", `${turn * 10}°`);
  draw();
});
openInput.addEventListener("input", () => setOpen(openInput.value / 100));

for (const input of viewer.querySelectorAll('[name="device"]')) {
  input.addEventListener("change", () => {
    current = input.value;
    load(current);
    for (const text of viewer.querySelectorAll("[data-parts]")) text.hidden = text.dataset.parts !== current;
    draw();
  });
  if (input.checked) current = input.value;
}
for (const text of viewer.querySelectorAll("[data-parts]")) text.hidden = text.dataset.parts !== current;

// About 2 MB of frames: wait until the viewer is close
new IntersectionObserver((entries, observer) => {
  if (!entries.some((entry) => entry.isIntersecting)) return;
  observer.disconnect();
  load(current);
}, { rootMargin: "800px" }).observe(viewer);
