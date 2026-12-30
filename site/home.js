// Home page: vibration demo.
const calm = matchMedia("(prefers-reduced-motion: reduce)");

// --- Vibrations. Timing copied from firmware/receiver/src/haptics.c ---
const SHORT = 90, LONG = 350, GAP = 130, PAUSE = 350;

const photo = document.getElementById("feel-photo");
const rings = document.getElementById("feel-rings");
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

function stop() {
  run++;
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(0);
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

document.addEventListener("visibilitychange", () => document.hidden && stop());
