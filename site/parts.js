// Shopping list: remembers what is ticked and adds up the rest.
const KEY = "obb-parts";
let saved = [];
try { saved = JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { /* private mode */ }

const boxes = [...document.querySelectorAll("[data-part]")];
for (const box of boxes) box.checked = saved.includes(box.dataset.part);

function update() {
  for (const stage of document.querySelectorAll("[data-stage]")) {
    let left = 0;
    for (const box of stage.querySelectorAll("[data-part]")) if (!box.checked) left += Number(box.dataset.cost ?? 0);
    stage.querySelector("[data-total]").textContent = `$${left.toLocaleString("en-US")} MXN`;
  }
  try { localStorage.setItem(KEY, JSON.stringify(boxes.filter((b) => b.checked).map((b) => b.dataset.part))); } catch { /* private mode */ }
}
document.addEventListener("change", (event) => event.target.matches("[data-part]") && update());
update();
