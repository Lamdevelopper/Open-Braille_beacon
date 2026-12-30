// Home page: vibration demo, 3D scene and image comparison.
const calm = matchMedia("(prefers-reduced-motion: reduce)");

// --- Vibrations. Timing copied from firmware/receiver/src/haptics.c ---
const SHORT = 90, LONG = 350, GAP = 130, PAUSE = 350;
const WALK = [[".", 2200], [".", 1000], [".", 450], ["... ... ...", 2600]];

const photo = document.getElementById("feel-photo");
const rings = document.getElementById("feel-rings");
const track = document.getElementById("track");
let run = 0;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

function wave(rings, ms) {
  const ring = document.createElement("i");
  rings.append(ring);
  const from = calm.matches ? "scale(1)" : "scale(.55)";
  ring.animate([{ opacity: 0.9, transform: from }, { opacity: 0.7, offset: 0.35 }, { opacity: 0, transform: "scale(1)" }], { duration: 500 + ms * 1.5, easing: "cubic-bezier(.23, 1, .32, 1)" }).onfinish = () => ring.remove();
}

function pulse(ms) {
  wave(rings, ms);
  if (calm.matches) return;
  const steps = Math.round(ms / 22);
  const shake = Array.from({ length: steps + 1 }, (_, i) => ({ transform: `translateX(${i % steps ? (i % 2 ? 2 : -2) : 0}px) scale(1.01)` }));
  photo.animate(shake, { duration: ms, easing: "linear" });
}

// Each pulse of the walk leaves a bar that runs to the left, like a paper recorder
function mark() {
  if (calm.matches) return;
  const bar = document.createElement("i");
  track.append(bar);
  bar.animate([{ transform: "none" }, { transform: `translateX(${-track.clientWidth - 12}px)` }], { duration: track.clientWidth * 9, easing: "linear" }).onfinish = () => bar.remove();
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

async function play(pattern, id, dots = [], record = false) {
  phone(pattern);
  let i = 0;
  for (const mark of pattern) {
    if (id !== run) break;
    if (mark === " ") { await wait(PAUSE); continue; }
    const ms = mark === "-" ? LONG : SHORT;
    const dot = dots[i++];
    dot?.classList.add("on");
    pulse(ms);
    if (record) mark();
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
    await play(pattern, id, [], true);
    // Short waits, so that moving the slider changes the rhythm at once
    while (id === run && performance.now() - began < Math.min(every, WALK[walk.value][1])) await wait(30);
  }
}

playButton.addEventListener("click", () => (playButton.textContent === startLabel ? walkLoop() : stop()));
walk.addEventListener("input", showZone);
document.addEventListener("visibilitychange", () => document.hidden && stop());

// --- Signal rings on the first photo: three waves, once ---
for (const spot of document.querySelectorAll("[data-rings]")) {
  spot.closest("[data-wipe]").addEventListener("arrive", async () => {
    await wait(1000);
    for (let i = 0; i < 3; i++) {
      wave(spot, 700);
      await wait(700);
    }
  }, { once: true });
}

// --- Scene: the scroll position is the timeline ---
{
  const scene = document.querySelector("[data-scene]");
  const canvas = scene.querySelector("canvas");
  const context = canvas.getContext("2d");
  const FRAMES = 40;
  const sets = {};
  let device = scene.querySelector('[name="device"]:checked').value;
  let shown = 0; // progress on screen, follows the scroll
  let running = false;

  const progress = () => {
    if (calm.matches) return 1;
    const box = scene.getBoundingClientRect();
    return Math.min(Math.max(-box.top / (box.height - innerHeight), 0), 1);
  };

  function load(name) {
    sets[name] ??= Array.from({ length: FRAMES }, (_, i) => {
      const image = new Image();
      image.onload = wake;
      image.src = `${scene.dataset.base}${name}/scroll-${String(i).padStart(2, "0")}.webp`;
      return image;
    });
  }

  function draw() {
    const set = sets[device];
    if (!set) return;
    // While frames load, the nearest one that is ready stands in
    const wanted = Math.round(shown * (FRAMES - 1));
    let image;
    for (let step = 0; step < FRAMES && !image; step++) image = [set[wanted - step], set[wanted + step]].find((i) => i?.complete && i.naturalWidth);
    if (!image) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
  }

  function label() {
    const items = [...scene.querySelectorAll(`[data-parts="${device}"] li`)];
    const last = items.findLastIndex((item) => shown >= Number(item.dataset.at) - 0.02);
    items.forEach((item, i) => item.classList.toggle("is-on", i === last));
  }

  function frame() {
    const goal = progress();
    shown = calm.matches || Math.abs(goal - shown) < 0.002 ? goal : shown + (goal - shown) * 0.2;
    draw();
    label();
    running = shown !== goal;
    if (running) requestAnimationFrame(frame);
  }
  function wake() {
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  }

  const pick = (name) => {
    device = name;
    load(name);
    for (const list of scene.querySelectorAll("[data-parts]")) list.hidden = list.dataset.parts !== name;
    wake();
  };
  for (const input of scene.querySelectorAll('[name="device"]')) input.addEventListener("change", () => pick(input.value));

  addEventListener("scroll", wake, { passive: true });
  addEventListener("resize", wake);
  // About 1 MB of frames: wait until the scene is near
  new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    pick(device);
  }, { rootMargin: "1200px" }).observe(scene);
}

// --- Concept against current design ---
{
  const box = document.querySelector("[data-compare]");
  const input = box.querySelector("input");
  const cut = (value) => box.style.setProperty("--cut", `${value}%`);
  let touched = false;
  input.addEventListener("input", () => { touched = true; cut(input.value); });
  // The first time, the bar moves by itself to show that it can be dragged
  box.parentElement.addEventListener("arrive", () => {
    if (calm.matches) return;
    const from = performance.now() + 900;
    const nudge = (now) => {
      if (touched) return;
      const t = Math.min(Math.max((now - from) / 1800, 0), 1);
      cut(50 - 22 * Math.sin(t * Math.PI * 2) * (1 - t * 0.3));
      if (t < 1) requestAnimationFrame(nudge);
      else cut(50);
    };
    requestAnimationFrame(nudge);
  }, { once: true });
}
