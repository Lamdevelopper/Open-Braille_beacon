import { batteryLife, countTags, receiverCost, tagCost } from "./planner-math.js";

const $ = (id) => document.getElementById(id);
const es = document.documentElement.lang === "es";
const number = (n, digits = 0) => n.toLocaleString(es ? "es-MX" : "en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const pesos = (n) => `$${number(Math.round(n / 10) * 10)}`;
const FIELDS = ["floors", "exits", "info", "stairs", "elevators", "doors", "signs", "receivers"];
const KEY = "obb-planner";

const read = (id) => {
  const input = $(id);
  return Math.min(Math.max(Math.round(Number(input.value) || 0), Number(input.min)), Number(input.max));
};

function update() {
  const values = Object.fromEntries(FIELDS.map((id) => [id, read(id)]));
  const { total, perFloor } = countTags(values);
  const cost = tagCost(total);
  const cheaper = cost.xiao <= cost.board ? "xiao" : "board";

  $("tags").textContent = number(total);
  $("dots").replaceChildren(...Array.from({ length: Math.min(total, 200) }, () => document.createElement("i")));
  $("cost-xiao").textContent = pesos(cost.xiao);
  $("cost-board").textContent = pesos(cost.board);
  $("cost-xiao").classList.toggle("best", total > 0 && cheaper === "xiao");
  $("cost-board").classList.toggle("best", total > 0 && cheaper === "board");
  $("cost-receivers").textContent = pesos(receiverCost(values.receivers));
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
  $("years-bar").style.clipPath = `inset(0 ${100 - Math.min(years / 10, 1) * 100}% 0 0 round 9px)`;
  $("shelf").textContent = over ? $("shelf").dataset.over : `${$("shelf").dataset.under} ${number(average, 0)} µA.`;
  $("missed").hidden = interval <= 3;
}
$("interval").addEventListener("input", updateBattery);
$("guiding").addEventListener("input", updateBattery);

update();
updateBattery();
