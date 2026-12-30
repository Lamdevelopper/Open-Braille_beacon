// Turning views of both devices, made of 36 rendered frames each.
const TURN = 36;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

for (const view of document.querySelectorAll("[data-turner]")) {
  const canvas = view.querySelector("canvas");
  const context = canvas.getContext("2d");
  const input = view.querySelector("input");
  const mod = (n) => ((n % TURN) + TURN) % TURN;
  let images;
  let turn = 0; // frame, with decimals
  let speed = 0; // frames per ms, after a flick
  let grab = null, ticking = false, last = 0;

  function draw() {
    const image = images?.[Math.round(turn) % TURN];
    if (!image?.complete || !image.naturalWidth) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
  }

  function tick(now) {
    const dt = Math.min(now - last, 50);
    last = now;
    if (!grab) {
      turn = mod(turn + speed * dt);
      speed *= Math.pow(0.996, dt);
    }
    input.value = Math.round(turn) % TURN;
    draw();
    ticking = !grab && Math.abs(speed) > 0.002;
    if (ticking) requestAnimationFrame(tick);
  }
  function wake() {
    if (ticking) return;
    ticking = true;
    last = performance.now();
    requestAnimationFrame(tick);
  }

  view.addEventListener("pointerdown", (event) => {
    if (grab || event.button || event.target === input) return;
    view.setPointerCapture(event.pointerId);
    grab = { id: event.pointerId, x: event.clientX, turn, trail: [[event.timeStamp, event.clientX]] };
    speed = 0;
  });
  view.addEventListener("pointermove", (event) => {
    if (event.pointerId !== grab?.id) return;
    // Dragging across the view is one full turn
    turn = mod(grab.turn + ((event.clientX - grab.x) / view.clientWidth) * TURN);
    grab.trail.push([event.timeStamp, event.clientX]);
    if (grab.trail.length > 6) grab.trail.shift();
    wake();
  });
  const release = (event) => {
    if (event.pointerId !== grab?.id) return;
    const [t0, x0] = grab.trail[0];
    const [t1, x1] = grab.trail.at(-1);
    if (!calm.matches && event.timeStamp - t1 < 60 && t1 > t0) speed = ((x1 - x0) / (t1 - t0) / view.clientWidth) * TURN;
    grab = null;
    wake();
  };
  view.addEventListener("pointerup", release);
  view.addEventListener("pointercancel", release);
  input.addEventListener("input", () => {
    speed = 0;
    turn = Number(input.value);
    input.setAttribute("aria-valuetext", `${turn * 10}°`);
    draw();
  });

  new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    images = Array.from({ length: TURN }, (_, i) => {
      const image = new Image();
      image.onload = draw;
      image.src = `${view.dataset.turner}${String(i).padStart(2, "0")}.webp`;
      return image;
    });
    // One slow turn on arrival shows that it is three-dimensional
    images.at(-1).addEventListener("load", () => { if (!calm.matches && !grab) { speed = 0.06; wake(); } }, { once: true });
  }, { rootMargin: "200px" }).observe(view);
}
