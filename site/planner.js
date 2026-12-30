import { batteryLife, countTags, receiverCost, tagCost } from "./planner-math.js";

const $ = (id) => document.getElementById(id);
const es = document.documentElement.lang === "es";
const number = (n, digits = 0) => n.toLocaleString(es ? "es-MX" : "en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const dollars = (n) => `$${number(Math.round(n))} USD`;
const FIELDS = ["floors", "exits", "info", "stairs", "elevators", "doors", "signs", "receivers"];
const KEY = "obb-planner";

const read = (id) => {
  const input = $(id);
  return Math.min(Math.max(Math.round(Number(input.value) || 0), Number(input.min)), Number(input.max));
};

// --- 3D building: one slab per floor, one light per tag ---
const tower = $("tower");
const SHOWN = 8; // floors that fit in the drawing
let spin = -38, spinSpeed = 0;
const pose = () => { tower.style.transform = `translateY(3%) rotateX(62deg) rotateZ(${spin}deg)`; };

function build(values, perFloor) {
  const count = Math.min(values.floors, SHOWN);
  while (tower.children.length > count) tower.lastElementChild.remove();
  while (tower.children.length < count) {
    const slab = Object.assign(document.createElement("div"), { className: "floor" });
    slab.style.opacity = 0;
    slab.style.transform = "translateZ(320px)";
    tower.append(slab);
    slab.getBoundingClientRect(); // start the transition from above
  }
  const gap = Math.min(64, 250 / Math.max(count, 1));
  [...tower.children].forEach((slab, i) => {
    slab.style.opacity = 1;
    slab.style.transform = `translateZ(${(i - (count - 1) / 2) * gap}px)`;
    const lights = Math.min(perFloor + (i ? 0 : values.exits + values.info), 48);
    while (slab.children.length > lights) slab.lastElementChild.remove();
    while (slab.children.length < lights) slab.append(document.createElement("i"));
  });
  $("more-floors").hidden = values.floors <= SHOWN;
}

{
  const box = tower.parentElement;
  let grab = null, last = 0;
  const glide = (now) => {
    if (grab) return;
    const dt = Math.min(now - last, 50);
    last = now;
    spin += spinSpeed * dt;
    spinSpeed *= Math.pow(0.996, dt);
    pose();
    if (Math.abs(spinSpeed) > 0.004) requestAnimationFrame(glide);
  };
  box.addEventListener("pointerdown", (event) => {
    if (grab || event.button) return;
    box.setPointerCapture(event.pointerId);
    grab = { id: event.pointerId, x: event.clientX, t: event.timeStamp };
    spinSpeed = 0;
  });
  box.addEventListener("pointermove", (event) => {
    if (event.pointerId !== grab?.id) return;
    const moved = (event.clientX - grab.x) * 0.4;
    spinSpeed = moved / Math.max(event.timeStamp - grab.t, 1);
    spin += moved;
    Object.assign(grab, { x: event.clientX, t: event.timeStamp });
    pose();
  });
  const release = (event) => {
    if (event.pointerId !== grab?.id) return;
    if (event.timeStamp - grab.t > 60 || matchMedia("(prefers-reduced-motion: reduce)").matches) spinSpeed = 0;
    grab = null;
    last = performance.now();
    requestAnimationFrame(glide);
  };
  box.addEventListener("pointerup", release);
  box.addEventListener("pointercancel", release);
  pose();
}

function update() {
  const values = Object.fromEntries(FIELDS.map((id) => [id, read(id)]));
  const { total, perFloor } = countTags(values);
  const cost = tagCost(total);
  const cheaper = cost.xiao <= cost.board ? "xiao" : "board";

  $("tags").textContent = number(total);
  build(values, perFloor);
  $("cost-xiao").textContent = dollars(cost.xiao);
  $("cost-board").textContent = dollars(cost.board);
  $("cost-xiao").classList.toggle("best", total > 0 && cheaper === "xiao");
  $("cost-board").classList.toggle("best", total > 0 && cheaper === "board");
  $("cost-receivers").textContent = dollars(receiverCost(values.receivers));
  $("cells").textContent = number(total * 2);
  $("advice").textContent = $("advice").dataset[total ? cheaper : "none"];
  $("crowded").hidden = perFloor <= 12;
  try { localStorage.setItem(KEY, JSON.stringify(values)); } catch { /* private mode */ }
}

try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  for (const id of FIELDS) if (Number.isInteger(saved?.[id])) $(id).value = saved[id];
} catch { /* nothing saved */ }

for (const id of FIELDS) {
  const input = $(id);
  const label = document.querySelector(`label[for="${id}"]`).textContent;
  const button = (sign, step, name) => {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: sign });
    b.setAttribute("aria-label", `${name}: ${label}`);
    b.addEventListener("click", () => {
      input.value = Math.min(Math.max(read(id) + step, Number(input.min)), Number(input.max));
      update();
    });
    return b;
  };
  const box = Object.assign(document.createElement("div"), { className: "stepper" });
  input.replaceWith(box);
  box.append(button("−", -1, es ? "Quitar" : "Remove"), input, button("+", 1, es ? "Añadir" : "Add"));
  input.addEventListener("input", update);
  input.addEventListener("change", () => { input.value = read(id); });
}

for (const example of document.querySelectorAll("[data-example]")) {
  example.addEventListener("click", () => {
    example.dataset.example.split(",").forEach((value, i) => { $(FIELDS[i]).value = value; });
    update();
  });
}
$("planner").addEventListener("submit", (event) => event.preventDefault());

function updateBattery() {
  const interval = Number($("interval").value);
  const guiding = Number($("guiding").value);
  const { average, years } = batteryLife(interval, guiding);
  const over = years >= 10;
  $("interval-out").textContent = `${number(interval, 1)} s`;
  $("guiding-out").textContent = guiding < 60 ? `${guiding} min` : `${number(guiding / 60, 1)} h`;
  $("years").textContent = over ? "10+" : `≈${number(years, years < 3 ? 1 : 0)}`;
  $("years-bar").style.clipPath = `inset(0 ${100 - Math.min(years / 10, 1) * 100}% 0 0)`;
  $("shelf").textContent = over ? $("shelf").dataset.over : `${$("shelf").dataset.under} ${number(average, 0)} µA.`;
  $("missed").hidden = interval <= 3;
}
$("interval").addEventListener("input", updateBattery);
$("guiding").addEventListener("input", updateBattery);

update();
updateBattery();
