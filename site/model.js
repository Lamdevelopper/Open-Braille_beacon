// Live 3D view of the tag and the clip in the opening screen.
// The still pictures stay in place until the models are ready, and remain when
// WebGL is missing or the visitor asked to save data.
//
// Drag turns. Shift, the right button, two fingers or the Move button shift the
// model. Arrow keys, plus, minus and 0 do the same without a pointer.
const showroom = document.querySelector(".showroom");
const studio = showroom.querySelector(".studio");
const toolbar = showroom.querySelector(".model-tools");
const es = document.documentElement.lang === "es";
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const compact = matchMedia("(max-width: 850px), (max-aspect-ratio: 5/4)");
const hover = matchMedia("(hover: hover) and (pointer: fine)");

const RAD = Math.PI / 180;
const DEVICES = { tag: { file: "tag.glb", height: 8.7 }, receiver: { file: "receiver.glb", height: 6.4 } };

// Where each device rests. x and y are pixels from the top left of the stage,
// size is the height of the device, and turn is pitch, yaw and roll in degrees.
function layout(view, width, height) {
  const small = compact.matches;
  const centre = small ? width / 2 : width * 0.73;
  const middle = height * (small ? 0.48 : 0.45);
  const hidden = { size: height * 0.5, turn: [10, 60, 0], shown: 0 };
  return {
    system: {
      tag: { ...hidden, x: centre, y: middle },
      receiver: {
        x: small ? width / 2 + height * 0.33 : width - height * 0.17,
        y: height * (small ? 0.62 : 0.58),
        size: height * (small ? 0.6 : 0.54), turn: [13, 27, -16], shown: 1,
      },
    },
    tag: {
      tag: { x: centre, y: middle, size: height * (small ? 0.84 : 0.68), turn: [14, 32, 10], shown: 1 },
      receiver: { ...hidden, x: width + height * 0.3, y: middle, turn: [13, -40, -20] },
    },
    receiver: {
      tag: { ...hidden, x: width + height * 0.3, y: middle },
      receiver: { x: centre, y: middle, size: height * (small ? 0.84 : 0.66), turn: [13, 30, -8], shown: 1 },
    },
  }[view];
}

/** Critically damped spring: no overshoot, and it can be retargeted at any time. */
class Spring {
  constructor(value) { this.value = this.target = value; this.speed = 0; }
  step(dt, response = 0.45) {
    const omega = (2 * Math.PI) / response;
    const gap = this.value - this.target;
    const pull = (this.speed + omega * gap) * dt;
    const decay = Math.exp(-omega * dt);
    this.value = this.target + (gap + pull) * decay;
    this.speed = (this.speed - omega * pull) * decay;
    return Math.abs(this.value - this.target) > 1e-4 || Math.abs(this.speed) > 1e-3;
  }
  jump(value = this.target) { this.value = this.target = value; this.speed = 0; }
}

/** Follow the pointer up to a limit, then resist more and more. */
function rubber(value, limit) {
  const over = Math.abs(value) - limit;
  return over <= 0 ? value : Math.sign(value) * (limit + (over * limit * 0.55) / (limit + 0.55 * over));
}

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

async function open3d() {
  const THREE = await import("./assets/vendor/three.js");
  const canvas = document.createElement("canvas");
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  // The browser may drop the graphics context, for example after sleep. Show the
  // pictures meanwhile, and light the studio again when it comes back.
  let light = () => {}, ready = false;
  const show = (live) => {
    studio.classList.toggle("is-live", live);
    toolbar.hidden = !live;
  };
  canvas.addEventListener("webglcontextlost", () => show(false));
  canvas.addEventListener("webglcontextrestored", () => {
    light();
    if (ready) show(true);
  });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(16, 1, 10, 200);
  camera.position.z = 60;

  // Photo studio: soft boxes reflected by the plastic, so that a black case
  // keeps a bright outline on a black page.
  const room = new THREE.Scene();
  const lamp = (x, y, z, wide, tall, power) => {
    const box = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    box.material.color.setScalar(power);
    box.position.set(x, y, z);
    box.lookAt(0, 0, 0);
    room.add(box);
  };
  room.background = new THREE.Color(0.035, 0.036, 0.038);
  lamp(-9, 2, 1, 5, 14, 9);
  lamp(9, 1, -3, 4, 14, 10);
  lamp(0, 10, 2, 12, 6, 6);
  lamp(3, 2, 11, 9, 7, 0.8);
  const studioLight = () => { scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.03).texture; };
  studioLight();
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(-4, 7, 8);
  scene.add(key);

  const loader = new THREE.GLTFLoader().setMeshoptDecoder(THREE.MeshoptDecoder);
  const models = {};
  await Promise.all(Object.entries(DEVICES).map(async ([id, { file }]) => {
    const { scene: body } = await loader.loadAsync(new URL("assets/models/" + file, import.meta.url).href);
    const holder = new THREE.Group();
    holder.add(body);
    scene.add(holder);
    // White plastic needs less light than black to keep its edges
    if (id === "tag") body.traverse((part) => { if (part.material) part.material.envMapIntensity = part.name === "tag-screws" ? 0.12 : 0.5; });
    const button = body.getObjectByName("receiver-button");
    models[id] = {
      id, holder, button,
      buttonRest: button?.position.z,
      place: Object.fromEntries(["x", "y", "size", "shown"].map((name) => [name, new Spring(0)])),
      rest: new THREE.Quaternion(),   // pose of the current view
      turned: new THREE.Quaternion(), // pose on screen, without the lean toward the cursor
      spin: new THREE.Vector2(),      // radians per second after letting go
      shift: { x: new Spring(0), y: new Spring(0) },
      zoom: new Spring(1),
      press: new Spring(0),
      returning: true,
    };
  }));

  let width = 0, height = 0, unit = 1, view = showroom.dataset.view, visible = true;
  let queued = 0, last = 0, moving = false, shakeUntil = 0;
  let drag = null;
  const lean = { x: new Spring(0), y: new Spring(0) };
  const axisX = new THREE.Vector3(1, 0, 0), axisY = new THREE.Vector3(0, 1, 0), axisZ = new THREE.Vector3(0, 0, 1);
  const step = new THREE.Quaternion();
  const active = () => models[view === "tag" ? "tag" : "receiver"];
  const wake = () => { if (!queued && visible) queued = requestAnimationFrame(frame); };
  const changed = () => toolbar.classList.add("is-changed");

  function rotate(pose, yaw, pitch) {
    pose.premultiply(step.setFromAxisAngle(axisY, yaw)).premultiply(step.setFromAxisAngle(axisX, pitch)).normalize();
  }

  function turn(model, yaw, pitch) {
    rotate(model.turned, yaw, pitch);
    model.returning = false;
  }

  function settle(jump = false) {
    const places = layout(view, width, height);
    for (const model of Object.values(models)) {
      const { turn: [pitch, yaw, roll], ...place } = places[model.id];
      for (const [name, value] of Object.entries(place)) {
        model.place[name].target = value;
        if (jump) model.place[name].jump();
      }
      model.rest.setFromEuler(new THREE.Euler(pitch * RAD, yaw * RAD, 0, "XYZ")).premultiply(step.setFromAxisAngle(axisZ, roll * RAD));
      if (jump && model.returning) model.turned.copy(model.rest);
    }
    wake();
  }

  function reset(model = active()) {
    model.returning = true;
    model.spin.set(0, 0);
    model.shift.x.target = model.shift.y.target = 0;
    model.zoom.target = 1;
    toolbar.classList.remove("is-changed");
    wake();
  }

  /** Advance one model. Returns true while something still moves. */
  function advance(model, dt) {
    let busy = false;
    for (const spring of [...Object.values(model.place), ...Object.values(model.shift), model.zoom, model.press]) {
      if (calm.matches) spring.jump();
      else busy = spring.step(dt, spring === model.press ? 0.14 : 0.55) || busy;
    }
    if (model.returning) {
      model.turned.slerp(model.rest, calm.matches ? 1 : 1 - Math.exp(-8 * dt));
      return model.turned.angleTo(model.rest) > 0.001 || busy;
    }
    if (drag?.model !== model && model.spin.length() > 0.02) {
      turn(model, model.spin.x * dt, model.spin.y * dt);
      model.spin.multiplyScalar(Math.exp(-2.6 * dt));
      return true;
    }
    return busy;
  }

  function frame(now) {
    queued = 0;
    const dt = Math.min(0.04, (now - (last || now - 16)) / 1000);
    last = now;
    const shaking = now < shakeUntil && !calm.matches;
    let busy = drag !== null || shaking;
    for (const spring of Object.values(lean)) busy = spring.step(dt, 0.6) || busy;

    for (const model of Object.values(models)) {
      busy = advance(model, dt) || busy;
      const { place, shift, holder } = model;
      const buzz = shaking && model.button ? Math.sin(now * 0.55) * 0.025 : 0;
      holder.visible = place.shown.value > 0.01;
      holder.position.set(
        (place.x.value + shift.x.value - width / 2) * unit + buzz,
        (height / 2 - place.y.value - shift.y.value) * unit, 0);
      holder.scale.setScalar(Math.max(0.001, (place.size.value * unit * model.zoom.value * place.shown.value) / DEVICES[model.id].height));
      holder.quaternion.copy(model.turned);
      if (model === active() && !calm.matches) rotate(holder.quaternion, lean.x.value, lean.y.value);
      if (model.button) model.button.position.z = model.buttonRest - model.press.value;
    }
    renderer.render(scene, camera);
    if (busy) wake();
    else last = 0;
  }

  function resize() {
    width = studio.clientWidth;
    height = studio.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    unit = (2 * camera.position.z * Math.tan((camera.fov / 2) * RAD)) / height;
    settle(true);
  }

  light = () => {
    studioLight();
    wake();
  };

  // --- Pointer ---------------------------------------------------------------
  const fingers = new Map();
  const ray = new THREE.Raycaster(), spot = new THREE.Vector2();

  function touchesButton(event) {
    const box = canvas.getBoundingClientRect();
    spot.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
    ray.setFromCamera(spot, camera);
    return ray.intersectObject(models.receiver.holder, true)[0]?.object === models.receiver.button;
  }

  // Fingers miss thin edges, so the grab area is a circle around the device
  function near(event) {
    const model = active(), box = canvas.getBoundingClientRect();
    const dx = event.clientX - box.left - model.place.x.value - model.shift.x.value;
    const dy = event.clientY - box.top - model.place.y.value - model.shift.y.value;
    return Math.hypot(dx, dy) < model.place.size.value * model.zoom.value * 0.58;
  }

  function shiftBy(dx, dy) {
    drag.shiftX += dx;
    drag.shiftY += dy;
    drag.model.shift.x.jump(rubber(drag.shiftX, width * 0.22));
    drag.model.shift.y.jump(rubber(drag.shiftY, height * 0.2));
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (!near(event) && !fingers.size) return;
    canvas.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const model = active();
    model.spin.set(0, 0);
    drag ??= { model, travel: 0, yaw: 0, pitch: 0, trail: [[event.timeStamp, 0, 0]], shiftX: model.shift.x.value, shiftY: model.shift.y.value };
    drag.slide = moving || event.shiftKey || event.button === 2;
    canvas.classList.add("is-held");
    wake();
  });

  canvas.addEventListener("pointermove", (event) => {
    if (!drag) {
      canvas.classList.toggle("is-near", near(event));
      return;
    }
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    const dx = event.clientX - finger.x, dy = event.clientY - finger.y;
    const { model } = drag;
    if (fingers.size > 1) {
      const other = [...fingers].find(([id]) => id !== event.pointerId)[1];
      const before = Math.hypot(finger.x - other.x, finger.y - other.y);
      const after = Math.hypot(event.clientX - other.x, event.clientY - other.y);
      model.zoom.jump(clamp((model.zoom.value * after) / Math.max(before, 1), 0.6, 1.7));
      shiftBy(dx / 2, dy / 2);
    } else if (drag.slide) {
      shiftBy(dx, dy);
    } else {
      // A drag across the device is half a turn, so the surface follows the finger
      const scale = Math.PI / model.place.size.value;
      turn(model, dx * scale, dy * scale);
      drag.yaw += dx * scale;
      drag.pitch += dy * scale;
      drag.trail.push([event.timeStamp, drag.yaw, drag.pitch]);
    }
    finger.x = event.clientX;
    finger.y = event.clientY;
    drag.travel += Math.hypot(dx, dy);
    if (drag.travel > 6) changed();
    wake();
  });

  function release(event) {
    if (!fingers.delete(event.pointerId) || fingers.size || !drag) return;
    const { model, trail, travel } = drag;
    drag = null;
    canvas.classList.remove("is-held");
    if (event.type === "pointerup" && travel < 6 && model.button && touchesButton(event)) pressButton();
    // Continue at the speed of the hand. A slow device reports few moves, so
    // compare the last position with the newest one at least 60 ms older.
    const end = trail.at(-1);
    const from = trail.findLast(([time]) => end[0] - time >= 60) ?? trail[0];
    const seconds = (end[0] - from[0]) / 1000;
    const stillMoving = event.timeStamp - end[0] < 90;
    if (event.type === "pointerup" && stillMoving && seconds > 0 && !calm.matches) {
      model.spin.set((end[1] - from[1]) / seconds, (end[2] - from[2]) / seconds).clampLength(0, 9);
    }
    wake();
  }
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("contextmenu", (event) => { if (near(event)) event.preventDefault(); });
  canvas.addEventListener("dblclick", () => reset());

  // The device leans a little toward the cursor
  showroom.addEventListener("pointermove", (event) => {
    if (!hover.matches || calm.matches || drag) return;
    lean.x.target = (event.clientX / innerWidth - 0.5) * 0.22;
    lean.y.target = (event.clientY / innerHeight - 0.5) * 0.14;
    wake();
  });
  showroom.addEventListener("pointerleave", () => {
    lean.x.target = lean.y.target = 0;
    wake();
  });

  // The button of the clip works: one short pulse, as in the firmware
  function pressButton() {
    models.receiver.press.target = 0.07;
    navigator.vibrate?.(90);
    shakeUntil = performance.now() + 90;
    setTimeout(() => { models.receiver.press.target = 0; wake(); }, 130);
    wake();
  }

  // --- Buttons and keyboard --------------------------------------------------
  function nudge(yaw, pitch) {
    const model = active();
    model.returning = false;
    // Enough speed to coast through the asked angle. Without motion, turn at once
    if (calm.matches) turn(model, yaw, pitch);
    else model.spin.set(yaw * 2.6, pitch * 2.6);
    changed();
    wake();
  }
  function slide(dx, dy) {
    const { shift } = active();
    shift.x.target = clamp(shift.x.target + dx, -width * 0.22, width * 0.22);
    shift.y.target = clamp(shift.y.target + dy, -height * 0.2, height * 0.2);
    changed();
    wake();
  }
  function grow(factor) {
    const { zoom } = active();
    zoom.target = clamp(zoom.target * factor, 0.6, 1.7);
    changed();
    wake();
  }

  toolbar.addEventListener("click", (event) => {
    const control = event.target.closest("button");
    if (!control) return;
    const action = control.dataset.model;
    if (action === "left") nudge(-Math.PI / 4, 0);
    if (action === "right") nudge(Math.PI / 4, 0);
    if (action === "reset") {
      reset();
      canvas.focus({ preventScroll: true }); // the control hides itself
    }
    if (action === "move") {
      moving = !moving;
      control.setAttribute("aria-pressed", moving);
      canvas.classList.toggle("is-moving", moving);
    }
  });

  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  canvas.addEventListener("keydown", (event) => {
    const arrow = ARROWS[event.key];
    if (arrow && (event.shiftKey || moving)) slide(arrow[0] * 30, arrow[1] * 30);
    else if (arrow) nudge((arrow[0] * Math.PI) / 8, (arrow[1] * Math.PI) / 8);
    else if (event.key === "+" || event.key === "=") grow(1.15);
    else if (event.key === "-") grow(1 / 1.15);
    else if (event.key === "0" || event.key === "Escape") reset();
    else if ((event.key === "Enter" || event.key === " ") && view !== "tag") pressButton();
    else return;
    event.preventDefault();
  });

  function describe() {
    const tag = view === "tag";
    canvas.setAttribute("aria-label", es
      ? "Modelo 3D " + (tag ? "de la baliza" : "del clip") + ". Flechas para girar, Mayúsculas y flechas para mover, más y menos para el tamaño, cero para volver."
      : "3D model of the " + (tag ? "tag" : "clip") + ". Arrow keys turn it, Shift and arrows move it, plus and minus resize it, zero puts it back.");
  }

  new MutationObserver(() => {
    if (view === showroom.dataset.view) return;
    view = showroom.dataset.view;
    Object.values(models).forEach((model) => reset(model));
    describe();
    settle();
  }).observe(showroom, { attributes: true, attributeFilter: ["data-view"] });

  canvas.className = "live-model";
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "application");
  describe();
  studio.append(canvas);
  new ResizeObserver(resize).observe(studio);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    wake();
  }).observe(studio);
  resize();
  await renderer.compileAsync(scene, camera);
  ready = true;
  requestAnimationFrame(() => {
    light();
    show(!renderer.getContext().isContextLost());
  });
}

const start = () => open3d().catch((error) => console.warn("3D view unavailable, keeping the pictures.", error));
if (!navigator.connection?.saveData) {
  const idle = () => ("requestIdleCallback" in window ? requestIdleCallback(start, { timeout: 1500 }) : setTimeout(start, 200));
  if (document.readyState === "complete") idle();
  else addEventListener("load", idle, { once: true });
}

