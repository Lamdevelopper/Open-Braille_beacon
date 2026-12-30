// "There is a sign hidden here": a small search that behaves like the receiver.
// It gives signal strength only, never direction, and uses the firmware rhythm.
// Every cue exists as sound, vibration, movement and text. There is no time limit.
const es = document.documentElement.lang === "es";
const root = document.getElementById("find");
const stage = document.getElementById("find-stage");
const pick = (selector) => root.querySelector(selector);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 850px)");
const zoneText = pick("#find-zone");

// Same values as firmware/receiver/src/haptics.c. Reach is a share of the stage, equal in width and height.
const SHORT = 90, GAP = 130, PAUSE = 350;
const ZONES = [
  { reach: 0.42, every: 2200, text: es ? "Lejos" : "Far" },
  { reach: 0.24, every: 1000, text: es ? "Medio" : "Medium" },
  { reach: 0.1, every: 450, text: es ? "Cerca" : "Near" },
  { reach: 0, every: 2600, text: es ? "Aquí" : "Here", arrived: true },
];
const DWELL = 1500; // time over the sign before it counts as found

let playing = false, sound = true, audio;
let here = { x: 0.5, y: 0.5 }, shown = { ...here }, sign = { x: 0.7, y: 0.4 };
let zone = null, lastPulse = 0, arrivedAt = 0, burst = [];

function beep() {
  if (!sound || !audio) return;
  const osc = audio.createOscillator(), gain = audio.createGain(), now = audio.currentTime;
  osc.type = "triangle";
  osc.frequency.value = 165;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.32, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + SHORT / 1000 + 0.05);
  osc.connect(gain).connect(audio.destination);
  osc.start(now);
  osc.stop(now + 0.2);
}

function pulse() {
  beep();
  navigator.vibrate?.(SHORT);
  const wave = document.createElement("i");
  wave.style.left = shown.x * 100 + "%";
  wave.style.top = shown.y * 100 + "%";
  pick(".find-waves").append(wave);
  const frames = calm.matches
    ? [{ opacity: 0.5, scale: 0.35 }, { opacity: 0, scale: 0.35 }]
    : [{ opacity: 0.75, scale: 0.12 }, { opacity: 0, scale: 1 }];
  wave.animate(frames, { duration: 1100, easing: "cubic-bezier(.23, 1, .32, 1)" }).onfinish = () => wave.remove();
}

function place(element, point) {
  element.style.transform = `translate(${point.x * stage.clientWidth}px, ${point.y * stage.clientHeight}px)`;
}

function currentZone() {
  const share = Math.hypot(here.x - sign.x, here.y - sign.y) / Math.SQRT2;
  return ZONES.find((z) => share >= z.reach);
}

function frame(now) {
  if (!playing) return;
  // The clip follows the pointer with a short, critically damped lag
  const follow = calm.matches ? 1 : 0.22;
  shown.x += (here.x - shown.x) * follow;
  shown.y += (here.y - shown.y) * follow;
  place(pick(".find-clip"), shown);

  const next = currentZone();
  if (next !== zone) {
    zone = next;
    zoneText.textContent = zone.text;
    arrivedAt = zone.arrived ? now : 0;
    burst = [];
    if (zone.arrived) lastPulse = -Infinity;
  }
  if (now - lastPulse >= zone.every) {
    lastPulse = now;
    // Arrival is three groups of three short pulses
    burst = zone.arrived
      ? Array.from({ length: 9 }, (_, i) => now + i * (SHORT + GAP) + Math.floor(i / 3) * PAUSE)
      : [now];
  }
  if (burst.length && now >= burst[0]) {
    burst.shift();
    pulse();
  }
  if (arrivedAt && now - arrivedAt > DWELL) return finish();
  requestAnimationFrame(frame);
}

function start() {
  audio ??= window.AudioContext ? new AudioContext() : null;
  audio?.resume();
  // Start and sign sit on opposite sides, so every round begins far away.
  // On narrow screens the sign stays high and leaves room for the closing text.
  const side = Math.random() < 0.5 ? -1 : 1;
  sign = { x: 0.5 + side * (narrow.matches ? 0.08 + Math.random() * 0.12 : 0.18 + Math.random() * 0.14), y: narrow.matches ? 0.26 + Math.random() * 0.14 : 0.36 + Math.random() * 0.26 };
  here = { x: 0.5 - side * 0.36, y: sign.y > 0.5 ? 0.2 : 0.74 };
  shown = { ...here };
  zone = null;
  lastPulse = -Infinity;
  playing = true;
  root.dataset.state = "playing";
  pick(".find-intro").inert = true;
  pick(".find-end").hidden = true;
  pick(".find-bar").hidden = false;
  stage.tabIndex = 0;
  stage.setAttribute("role", "application");
  stage.setAttribute("aria-label", es ? "Zona de búsqueda. Usa las flechas para moverte y Escape para salir." : "Search area. Use the arrow keys to move and Escape to leave.");
  stage.focus({ preventScroll: true });
  requestAnimationFrame(frame);
}

function stop(state) {
  playing = false;
  navigator.vibrate?.(0);
  root.dataset.state = state;
  pick(".find-bar").hidden = true;
  stage.removeAttribute("role");
  stage.removeAttribute("aria-label");
  stage.removeAttribute("tabindex");
}

function finish(found = true) {
  stop("found");
  // The sign sits at 58 % of the picture, so the light opens exactly over it
  const picture = pick(".find-sign"), width = Math.max(620, stage.clientWidth * 0.82), height = width * 940 / 1672;
  picture.style.width = width + "px";
  picture.style.left = sign.x * stage.clientWidth - width * 0.58 + "px";
  picture.style.top = sign.y * stage.clientHeight - height * 0.5 + "px";
  const end = pick(".find-end");
  end.hidden = false;
  end.dataset.side = sign.x > 0.5 ? "left" : "right";
  const title = end.querySelector("h2");
  title.textContent = found ? title.dataset.found : title.dataset.shown;
  title.focus({ preventScroll: true });
}

function leave() {
  stop("idle");
  pick(".find-intro").inert = false;
  // The button becomes focusable once its fade has begun
  setTimeout(() => pick(".find-intro button").focus({ preventScroll: true }), 60);
}

root.addEventListener("click", (event) => {
  const action = event.target.closest("[data-find]")?.dataset.find;
  if (action === "start") start();
  if (action === "exit") leave();
  if (action === "show") finish(false);
  if (action === "sound") {
    sound = !sound;
    event.target.setAttribute("aria-pressed", sound);
  }
});

function moveTo(event) {
  if (!playing) return;
  const box = stage.getBoundingClientRect();
  here = {
    x: Math.min(0.98, Math.max(0.02, (event.clientX - box.left) / box.width)),
    y: Math.min(0.98, Math.max(0.02, (event.clientY - box.top) / box.height)),
  };
}
stage.addEventListener("pointermove", moveTo);
stage.addEventListener("pointerdown", moveTo);

stage.addEventListener("keydown", (event) => {
  if (!playing) return;
  if (event.key === "Escape") return leave();
  const step = event.shiftKey ? 0.015 : 0.05;
  const [dx, dy] = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key] ?? [];
  if (dx === undefined) return;
  event.preventDefault();
  here = { x: Math.min(0.98, Math.max(0.02, here.x + dx)), y: Math.min(0.98, Math.max(0.02, here.y + dy)) };
});

// Never keep buzzing when the search is out of sight
new IntersectionObserver(([entry]) => { if (!entry.isIntersecting && playing) stop("idle"), (pick(".find-intro").inert = false); }).observe(root);
document.addEventListener("visibilitychange", () => { if (document.hidden && playing) leave(); });

