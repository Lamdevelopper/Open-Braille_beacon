// Progressive enhancement for build.html. Content and downloads remain usable
// without JavaScript; this module adds route state, shared progress, firmware
// resolution from the publish manifest, and reviewable GitHub issue drafts.

export const FIRMWARE_FIELDS = ["tagFull", "tagUpdate", "tagXiao", "receiver"];
export const TAG_ROUTES = ["full", "smt", "manual"];
const SAFE_FILE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const SAFE_VERSION = /^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/;

export const TASKS = {
  footprint: {
    title: { es: "Comprobar la huella de BT1 con un portapilas real", en: "Check the BT1 footprint against a real battery holder" },
  },
  board: {
    title: { es: "Documentar el primer montaje de la baliza", en: "Document the first tag build" },
  },
  power: {
    title: { es: "Medir consumo y alcance con la baliza completa", en: "Measure power draw and range with the assembled tag" },
  },
  users: {
    title: { es: "Probar la vibración y la orientación con usuarios", en: "Test vibration and guidance with users" },
  },
};

/** Parse only supported choices. Invalid or missing values keep a safe default. */
export function parseTutorialState(search = "", hash = "") {
  const q = new URLSearchParams(search);
  const device = q.get("device") === "receiver" ? "receiver" : "tag";
  const route = device === "tag" && TAG_ROUTES.includes(q.get("route")) ? q.get("route") : "full";
  // Step by step is the default. A shared link explicitly asks for guide view.
  const requestedView = q.get("view") || q.get("mode");
  const view = requestedView === "guide" ? "guide" : "steps";
  let step = null;
  const anchor = String(hash).replace(/^#/, "");
  if (anchor.startsWith("step-")) step = anchor.slice(5);
  else if (q.has("step")) step = q.get("step");
  // Firmware selection is independent of the guide steps: a person testing a
  // pair may read the receiver guide while selecting the beacon file.
  const requestedFirmware = q.get("fw");
  const fw = FIRMWARE_FIELDS.includes(requestedFirmware) ? requestedFirmware : null;
  return { device, route, view, step, fw };
}

/** Firmware options depend on the selected hardware, never on its availability. */
export function firmwareKindsFor(device) {
  return device === "receiver" ? ["receiver"] : ["tagFull", "tagUpdate", "tagXiao"];
}

export function defaultFirmware(device) {
  return device === "receiver" ? "receiver" : "tagFull";
}

/** Omit default values so shared URLs stay short and readable. */
export function stateQuery(state) {
  const q = new URLSearchParams();
  q.set("device", state.device);
  if (state.device === "tag" && state.route !== "full") q.set("route", state.route);
  if (state.view === "guide") q.set("view", "guide");
  if (state.step) q.set("step", state.step);
  if (state.fw) q.set("fw", state.fw);
  return "?" + q.toString();
}

/**
 * Resolve exactly one file from site/firmware/latest.json.
 * A missing or unsafe entry is an error; it never falls back to another board.
 */
export function firmwareDescriptor(manifest, kind) {
  if (!FIRMWARE_FIELDS.includes(kind)) return { ok: false, kind, reason: "unknown-board" };
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    return { ok: false, kind, reason: "unavailable" };
  }
  const raw = manifest[kind];
  if (typeof raw !== "string" || !raw.trim()) return { ok: false, kind, reason: "missing-file" };
  if (!SAFE_FILE.test(raw) || raw.includes("..")) return { ok: false, kind, reason: "invalid-file" };
  const version = kind === "receiver" ? manifest.receiverVersion : manifest.version;
  const safeVersion = typeof version === "string" && SAFE_VERSION.test(version) ? version : "";
  return { ok: true, kind, file: raw, version: safeVersion };
}

export function progressScope(state) {
  return state.device + ":" + state.route;
}

export function completionState(stepIds, completed = []) {
  const done = new Set(completed);
  const count = stepIds.filter((id) => done.has(id)).length;
  return { count, total: stepIds.length, percent: stepIds.length ? Math.round((count / stepIds.length) * 100) : 0 };
}

function cleanLine(value, fallback = "No indicado") {
  const text = String(value ?? "").replace(/\r\n?/g, "\n").trim();
  return text || fallback;
}

/**
 * Build a public GitHub draft from controlled guide context and user-entered
 * details. Callers pass only what the visitor can review in the preview.
 */
export function issueDraft(context) {
  const lang = context.lang === "en" ? "en" : "es";
  const isTask = context.kind === "task";
  const device = context.device === "receiver" ? "receiver" : "tag";
  const rev = device === "tag" ? "0.3" : "0.1";
  const route = device === "tag" && TAG_ROUTES.includes(context.route) ? context.route : "full";
  const task = isTask && TASKS[context.taskId] ? TASKS[context.taskId] : null;
  const stepTitle = cleanLine(context.stepTitle, isTask ? task?.title[lang] || TASKS.footprint.title[lang] : "");
  const routeLabel = {
    full: lang === "es" ? "Placa completamente soldada" : "Fully assembled board",
    smt: lang === "es" ? "Montaje superficial en fábrica; SW1 y BT1 en casa" : "Factory SMD assembly; SW1 and BT1 fitted at home",
    manual: lang === "es" ? "Placa desnuda y soldadura manual" : "Bare board, hand soldered",
  }[route];
  const kindLabel = isTask
    ? lang === "es" ? "Tarea de colaboración" : "Contribution task"
    : lang === "es" ? "Problema en una operación" : "Problem with an operation";
  const stepLabel = isTask ? stepTitle : stepTitle || (lang === "es" ? "Consulta general de la guía" : "General guide question");
  const title = isTask
    ? (lang === "es" ? "[Colaboración] " : "[Contribution] ") + stepTitle
    : (lang === "es" ? "[Prueba] " : "[Build test] ") + (device === "tag" ? (lang === "es" ? "Baliza" : "Tag") : "Clip") + " " + (device === "tag" ? "0.3" : "0.1") + " · " + stepLabel;
  const headings = lang === "es"
    ? ["Contexto automático de la guía", "Dispositivo", "Revisión", "Método de fabricación", "Firmware seleccionado en la guía", "Tipo de informe", "Operación o tarea", "Condiciones y resultado", "Qué intentaba hacer", "Qué ocurrió o qué encontré", "Mediciones", "Evidencia", "Comprobaciones antes de enviar"]
    : ["Automatic guide context", "Device", "Revision", "Fabrication method", "Firmware selected in the guide", "Report type", "Operation or task", "Conditions and result", "What I was trying to do", "What happened or what I found", "Measurements", "Evidence", "Checks before submitting"];
  const fields = context.fields || {};
  const firmware = cleanLine(context.firmwareFile, lang === "es" ? "Sin archivo indicado" : "No file selected");
  const sections = [
    "# " + headings[0],
    "- " + headings[1] + ": " + (device === "tag" ? (lang === "es" ? "Baliza Raytac" : "Raytac wall tag") : (lang === "es" ? "Clip con XIAO" : "XIAO clip")),
    "- " + headings[2] + ": " + rev,
    "- " + headings[3] + ": " + routeLabel,
    "- " + headings[4] + ": " + firmware + (lang === "es" ? " (confirma abajo la versión realmente instalada si es distinta)" : " (confirm below the version actually installed if different)"),
    "- " + headings[5] + ": " + kindLabel,
    "- " + headings[6] + ": " + stepLabel,
    "",
    "# " + headings[7],
    "- [ ] " + (lang === "es" ? "Probado en hardware físico" : "Tested on physical hardware"),
    "- [ ] " + (lang === "es" ? "Solo en diseño, lectura de archivos o simulador" : "Design review, file inspection or simulator only"),
    "",
    "## " + headings[8],
    cleanLine(fields.expected),
    "",
    "## " + (lang === "es" ? "Condiciones" : "Conditions"),
    cleanLine(fields.environment),
    "",
    "## " + headings[9],
    cleanLine(fields.observed),
    "",
    "## " + headings[10],
    cleanLine(fields.measurements, lang === "es" ? "Sin medición" : "No measurement"),
    "",
    "## " + headings[11],
    cleanLine(fields.evidence, lang === "es" ? "Sin evidencia adjunta todavía" : "No evidence attached yet"),
    "",
    "## " + headings[12],
    "- [ ] " + (lang === "es" ? "Revisé el borrador y retiré precios privados, datos de contacto y ubicaciones." : "I reviewed the draft and removed private prices, contact details and locations."),
    "- [ ] " + (lang === "es" ? "Comprobé que la revisión y la ruta corresponden a la unidad o archivo que usé." : "I checked that the revision and route belong to the unit or file I used."),
  ];
  return { title: title.replace(/\s+/g, " ").slice(0, 180), body: sections.join("\n") };
}

export function githubIssueUrl(repo, draft) {
  const base = String(repo).replace(/\/$/, "");
  return base + "/issues/new?" + new URLSearchParams({ title: draft.title, body: draft.body }).toString();
}

export function githubSearchUrl(repo, query) {
  const base = String(repo).replace(/\/$/, "");
  return base + "/issues?q=" + encodeURIComponent("is:issue " + query);
}

function initTutorial() {
  const root = document.querySelector("[data-tutorial]");
  if (!root) return;
  const lang = document.documentElement.lang.startsWith("es") ? "es" : "en";
  const repo = root.dataset.repo || "https://github.com/Lamdevelopper/Open-Braille_beacon";
  const actions = [...root.querySelectorAll(".tut-action")];
  const STORAGE_KEY = "obb-tutorial-progress-v1";
  const reducedQuery = matchMedia("(prefers-reduced-motion: reduce)");
  let stored = (() => {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return value && typeof value === "object" ? value : {};
    } catch { return {}; }
  })();
  const saveStore = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(stored)); } catch { /* optional */ } };
  const decodeHash = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return location.hash.slice(1); } };
  const rawHash = decodeHash();
  const dialogHash = ["firmware","collaborate","report"].includes(rawHash);
  const incomingStepHash = rawHash.startsWith("step-");
  const incomingAnchor = rawHash && !incomingStepHash && !dialogHash ? document.getElementById(rawHash) : null;
  let state = parseTutorialState(location.search, location.hash);
  let activeAction = null;
  let manifest = null;
  let assemblyManifest = null;
  let manifestStatus = "loading";
  let slideAnimation = null;
  let playbackFrame = 0;
  let playbackToken = 0;
  let segmentSignature = "";
  let reportAction = null;

  const status = root.querySelector("[data-tut-status]");
  const titleTags = [...root.querySelectorAll("[data-title-device]")];
  const deviceButtons = [...root.querySelectorAll("[data-device-choice]")];
  const deviceSelect = root.querySelector("[data-device-select]");
  const routeButtons = [...root.querySelectorAll("[data-route-choice]")];
  const routeSelect = root.querySelector("[data-route-select]");
  const routeControls = [...root.querySelectorAll("[data-route-control]")];
  const viewButtons = [...root.querySelectorAll("[data-view-choice]")];
  const prevButton = root.querySelector("[data-step-prev]");
  const nextButton = root.querySelector("[data-step-next]");
  const progressBar = root.querySelector("[data-progress-bar]");
  const progressText = root.querySelector("[data-progress-text]");
  const guideCount = root.querySelector("[data-guide-count]");
  const fwDialog = root.querySelector("[data-fw-dialog]");
  const collabDialog = root.querySelector("[data-collab-dialog]");

  const eligibleActions = () => actions.filter((action) =>
    action.dataset.device === state.device && action.dataset.routes.split(/\s+/).includes(state.route));
  const scopeKey = () => progressScope(state);
  const completed = () => new Set(stored.completed?.[scopeKey()] || []);
  const titleOf = (action) => action?.querySelector("h2")?.textContent.trim() || "";
  const pad = (value) => String(value).padStart(2, "0");
  const say = (message) => {
    if (!status) return;
    status.textContent = "";
    requestAnimationFrame(() => { status.textContent = message; });
  };

  function resolveStep(raw) {
    if (raw === null || raw === undefined || raw === "") return null;
    let key = String(raw).replace(/^#/, "");
    if (key.startsWith("step-")) key = key.slice(6);
    const list = eligibleActions();
    const direct = list.find((action) => action.dataset.action === key);
    if (direct) return direct;
    const grouped = list.filter((action) => action.dataset.group === key);
    if (grouped.length) return grouped[0];
    if (key === "solder") return list.find((action) => action.dataset.group === "receive") || list[0] || null;
    return null;
  }

  function restoreStep() {
    const list = eligibleActions();
    if (state.step !== null) {
      const resolved = resolveStep(state.step);
      if (resolved) return resolved;
    }
    const saved = stored.last?.[scopeKey()];
    if (Number.isInteger(saved) && saved >= 0 && saved < list.length) return list[saved];
    return list[0] || null;
  }

  function initialActive() {
    const list = eligibleActions();
    const resolved = resolveStep(state.step);
    if (resolved) return resolved;
    if (incomingAnchor) {
      const container = incomingAnchor.closest(".tut-action");
      if (container && list.includes(container)) return container;
      if (rawHash === "bt1" || rawHash === "reed" || rawHash === "sw2") {
        const inspection = list.find((action) => action.dataset.action === "tag-inspect") || list.find((action) => action.dataset.action === "receiver-front");
        if (inspection) return inspection;
      }
      if (rawHash === "step-solder") return resolveStep("receive") || list[0] || null;
    }
    const saved = stored.last?.[scopeKey()];
    if (Number.isInteger(saved) && saved >= 0 && saved < list.length) return list[saved];
    return list[0] || null;
  }

  function updateUrl() {
    const url = new URL(location.href);
    url.search = stateQuery(state);
    url.hash = "";
    history.replaceState(null, "", url);
  }

  function rememberStep() {
    stored.last ||= {};
    stored.last[scopeKey()] = eligibleActions().indexOf(activeAction);
    saveStore();
  }

  function localizeLink() {
    const link = document.querySelector(".nav-lang");
    if (!link) return;
    const url = new URL(link.getAttribute("href"), location.href);
    url.search = stateQuery({ ...state, step: state.step || activeAction?.dataset.action || null });
    link.href = url.href;
  }

  function renderSegments(list) {
    const signature = list.map((action) => action.dataset.action).join(",");
    if (signature === segmentSignature) return;
    segmentSignature = signature;
    progressBar.textContent = "";
    list.forEach((action) => {
      const seg = document.createElement("span");
      seg.className = "tut-segment";
      seg.dataset.segment = action.dataset.action;
      const fill = document.createElement("i");
      seg.append(fill);
      progressBar.append(seg);
    });
  }

  function renderProgress() {
    const list = eligibleActions();
    const done = completed();
    renderSegments(list);
    let count = 0;
    list.forEach((action) => {
      const isDone = done.has(action.dataset.action);
      if (isDone) count += 1;
      const seg = progressBar.querySelector('[data-segment="' + action.dataset.action + '"]');
      if (seg) {
        seg.classList.toggle("is-done", isDone);
        seg.classList.toggle("is-current", action === activeAction);
      }
      const check = action.querySelector("[data-check-action]");
      if (check) check.checked = isDone;
      action.dataset.complete = String(isDone);
    });
    progressBar.setAttribute("aria-valuemax", String(list.length));
    progressBar.setAttribute("aria-valuenow", String(count));
    progressBar.setAttribute("aria-valuetext", lang === "es" ? count + " de " + list.length + " operaciones completadas" : count + " of " + list.length + " operations completed");
    progressText.textContent = count + " / " + list.length;
    if (guideCount) guideCount.textContent = list.length + (lang === "es" ? " acciones · guardado en este navegador" : " actions · saved in this browser");
  }

  function renderChrome(list) {
    root.dataset.view = state.view;
    root.dataset.device = state.device;
    root.dataset.route = state.route;
    document.body.classList.toggle("tut-stepping", state.view === "steps");
    titleTags.forEach((node) => { node.hidden = node.dataset.titleDevice !== state.device; });
    deviceButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.deviceChoice === state.device)));
    if (deviceSelect) deviceSelect.value = state.device;
    routeButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.routeChoice === state.route)));
    if (routeSelect) routeSelect.value = state.route;
    routeControls.forEach((control) => { control.hidden = state.device !== "tag"; });
    viewButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.viewChoice === state.view)));
    const index = list.indexOf(activeAction);
    if (prevButton) prevButton.disabled = index <= 0;
    if (nextButton) nextButton.disabled = index >= list.length - 1;
  }

  function renderActions(list) {
    actions.forEach((action) => {
      const eligible = list.includes(action);
      action.hidden = !eligible || (state.view === "steps" && action !== activeAction);
      action.dataset.current = String(action === activeAction);
      action.querySelectorAll("[data-route]").forEach((node) => {
        node.hidden = !node.dataset.route.split(/\s+/).includes(state.route);
      });
      if (eligible) {
        const number = String(list.indexOf(action) + 1);
        action.dataset.number = number;
        const idx = action.querySelector("[data-index]");
        if (idx) idx.textContent = number;
        action.querySelectorAll("[data-marker-number]").forEach((marker) => { marker.textContent = number; });
      }
    });
  }

  function renderAll() {
    const list = eligibleActions();
    if (!list.includes(activeAction)) activeAction = list[0] || null;
    renderChrome(list);
    renderActions(list);
    renderProgress();
    renderFirmware();
    updateDraft();
    localizeLink();
  }


  const assembleBase = new URL(root.dataset.assemblyBase || "/assets/assembly/", location.href);
  const previewBase = new URL("../tutorial/previews/", assembleBase);
  // Tight alpha union of frame 00 and frame 23 (12 px breathing room), measured
  // from the rendered RGBA files. New sequence ids get the same bounds in JS.
  const FRAME_BOUNDS = {
    "tag-board": { x:216, y:42, w:768, h:809 },
    "tag-cells": { x:198, y:52, w:804, h:797 },
    "tag-cover": { x:186, y:46, w:827, h:809 },
    "tag-holder": { x:222, y:50, w:755, h:807 },
    "tag-reed": { x:213, y:38, w:774, h:819 },
    "tag-screws": { x:226, y:60, w:748, h:787 },
    "receiver-battery": { x:218, y:39, w:764, h:787 },
    "receiver-board": { x:184, y:36, w:832, h:787 },
    "receiver-clip": { x:306, y:61, w:594, h:769 },
    "receiver-cover": { x:258, y:64, w:678, h:771 },
    "receiver-motor": { x:128, y:56, w:944, h:751 },
    "receiver-xiao": { x:231, y:43, w:792, h:801 }
  };
  function measureUnion(first, last, width, height) {
    try {
      const canvas = new OffscreenCanvas(width, height);
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const box = { x0: width, y0: height, x1: 0, y1: 0 };
      for (const bitmap of [first, last]) {
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(bitmap, 0, 0);
        const data = ctx.getImageData(0, 0, width, height).data;
        for (let y = 0; y < height; y += 1) {
          for (let x = 0; x < width; x += 1) {
            if (data[(y * width + x) * 4 + 3] > 8) {
              if (x < box.x0) box.x0 = x; if (x + 1 > box.x1) box.x1 = x + 1;
              if (y < box.y0) box.y0 = y; if (y + 1 > box.y1) box.y1 = y + 1;
            }
          }
        }
      }
      if (box.x1 <= box.x0) return { x:0, y:0, w:width, h:height };
      const x = Math.max(0, box.x0 - 12), y = Math.max(0, box.y0 - 12);
      return { x, y, w: Math.min(width, box.x1 + 12) - x, h: Math.min(height, box.y1 + 12) - y };
    } catch { return { x:0, y:0, w:width, h:height }; }
  }
  function boundsFor(id, first, last, width, height) {
    if (FRAME_BOUNDS[id]) return FRAME_BOUNDS[id];
    const measured = measureUnion(first, last, width, height);
    FRAME_BOUNDS[id] = measured;
    return measured;
  }
  const sequenceCache = new Map();
  let activeSequence = null;

  function validAssemblyEntry(entry) {
    return entry && Number.isInteger(entry.frames) && entry.frames >= 2 && entry.frames <= 240 &&
      Number.isInteger(entry.width) && entry.width > 0 && entry.width <= 4096 &&
      Number.isInteger(entry.height) && entry.height > 0 && entry.height <= 4096;
  }

  function evictSequences(keep) {
    for (const [id, entry] of sequenceCache) {
      if (keep.has(id)) continue;
      if (entry.discard) continue;
      entry.discard = true;
      if (entry.data) entry.data.bitmaps.forEach((bitmap) => bitmap.close?.());
      sequenceCache.delete(id);
    }
  }

  function loadSequence(id, meta, onFirst) {
    const cached = sequenceCache.get(id);
    if (cached) {
      if (onFirst && cached.data) {
        onFirst(cached.data.bitmaps[0], cached.data.bounds);
      }
      return cached.promise;
    }
    const entry = { discard: false, data: null, promise: null, onFirst, bounds: FRAME_BOUNDS[id] || null };
    entry.promise = (async () => {
      const jobs = [];
      for (let i = 0; i < meta.frames; i += 1) {
        const url = new URL(id + "/" + pad(i) + ".webp", assembleBase).href;
        jobs.push((async () => {
          const response = await fetch(url);
          if (!response.ok) throw new Error("Frame " + i + " missing");
          const blob = await response.blob();
          const bitmap = await createImageBitmap(blob);
          if (entry.discard) { bitmap.close?.(); throw new Error("Sequence no longer needed"); }
          return bitmap;
        })());
      }
      // Paint frame zero as soon as it is decoded when bounds are already known,
      // while the remaining frames are still loading.
      const first = await jobs[0];
      let firstSent = false;
      if (!entry.discard && entry.bounds) { entry.onFirst?.(first, entry.bounds); firstSent = true; }
      const bitmaps = await Promise.all(jobs);
      if (entry.discard) {
        bitmaps.forEach((bitmap) => bitmap.close?.());
        throw new Error("Sequence no longer needed");
      }
      if (!entry.bounds) entry.bounds = boundsFor(id, bitmaps[0], bitmaps[bitmaps.length - 1], meta.width, meta.height);
      if (!firstSent && !entry.discard) entry.onFirst?.(first, entry.bounds);
      const data = { id, bitmaps, frames: bitmaps.length, width: meta.width, height: meta.height, bounds: entry.bounds };
      entry.data = data;
      return data;
    })();
    sequenceCache.set(id, entry);
    return entry.promise;
  }

  function createSequenceElements(action, meta) {
    if (action.querySelector(".tut-canvas")) return;
    const visual = action.querySelector("[data-visual]");
    const fallback = visual.querySelector(".tut-fallback");
    const alt = fallback?.alt || "";
    const id = action.dataset.sequence;
    const canvas = document.createElement("canvas");
    canvas.className = "tut-canvas";
    canvas.width = meta.width;
    canvas.height = meta.height;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", alt);
    const hasCropped = Boolean(FRAME_BOUNDS[id]);
    const frameSrc = (index, kind) => (hasCropped ? new URL(id + "-" + kind + ".webp", previewBase) : new URL(id + "/" + pad(index) + ".webp", assembleBase)).href;
    const preview = document.createElement("img");
    preview.className = "tut-preview";
    preview.alt = "";
    preview.decoding = "sync";
    preview.src = frameSrc(0, "first");
    const poster = document.createElement("img");
    poster.className = "tut-poster";
    poster.loading = "lazy";
    poster.decoding = "async";
    poster.alt = alt;
    poster.src = frameSrc(meta.frames - 1, "seated");
    poster.addEventListener("error", () => {
      action.dataset.seqReady = "false";
      action.classList.remove("is-seq-active");
      evictSequences(new Set());
    });
    const stills = document.createElement("div");
    stills.className = "tut-stills";
    const makeStill = (index, label) => {
      const figure = document.createElement("figure");
      const img = document.createElement("img");
      img.alt = (lang === "es" ? label + ": " : label + ": ") + alt;
      img.src = index === 0 ? frameSrc(0, "first") : frameSrc(meta.frames - 1, "seated");
      img.loading = "lazy";
      const caption = document.createElement("figcaption");
      caption.textContent = label;
      figure.append(img, caption);
      return figure;
    };
    stills.append(makeStill(0, lang === "es" ? "Separado" : "Separated"), makeStill(meta.frames - 1, lang === "es" ? "Montado" : "Seated"));
    const controls = document.createElement("div");
    controls.className = "tut-playback";
    controls.dataset.playback = "";
    const replay = document.createElement("button");
    replay.type = "button";
    replay.className = "tut-replay";
    replay.dataset.replay = "";
    replay.setAttribute("aria-label", lang === "es" ? "Repetir animación" : "Replay animation");
    replay.innerHTML = '<span aria-hidden="true">↻</span>';
    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "0";
    slider.max = String(meta.frames - 1);
    slider.step = "1";
    slider.value = String(meta.frames - 1);
    slider.dataset.scrub = "";
    slider.setAttribute("aria-label", lang === "es" ? "Avance del ensamble" : "Assembly progress");
    slider.setAttribute("aria-valuetext", (lang === "es" ? "Montado" : "Seated"));
    const loading = document.createElement("span");
    loading.className = "tut-loading";
    loading.textContent = lang === "es" ? "Preparando animación…" : "Preparing animation…";
    controls.append(replay, slider);
    visual.append(canvas, preview, poster, stills, controls, loading);
  }

  function setupSequences(manifest) {
    if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) return;
    actions.filter((action) => action.dataset.sequence).forEach((action) => {
      const id = action.dataset.sequence;
      const meta = manifest[id];
      if (!/^[a-z0-9-]+$/.test(id) || !validAssemblyEntry(meta)) {
        action.dataset.seqReady = "false";
        return;
      }
      action.dataset.seqReady = "true";
      createSequenceElements(action, meta);
    });
  }

  function drawSequenceFrame(seq, index) {
    const bounded = Math.max(0, Math.min(seq.frames - 1, index));
    const bounds = seq.bounds;
    seq.ctx.clearRect(0, 0, seq.canvas.width, seq.canvas.height);
    seq.ctx.drawImage(seq.bitmaps[bounded], bounds.x, bounds.y, bounds.w, bounds.h, 0, 0, seq.canvas.width, seq.canvas.height);
    seq.index = bounded;
    if (seq.slider) {
      seq.slider.value = String(bounded);
      const progress = bounded / (seq.frames - 1);
      seq.slider.setAttribute("aria-valuetext", lang === "es"
        ? (bounded === seq.frames - 1 ? "Montado" : bounded === 0 ? "Separado" : "Avance " + Math.round(progress * 100) + " %")
        : (bounded === seq.frames - 1 ? "Seated" : bounded === 0 ? "Separated" : "Progress " + Math.round(progress * 100) + "%"));
    }
  }

  function stopPlayback() {
    if (playbackFrame) cancelAnimationFrame(playbackFrame);
    playbackFrame = 0;
  }

  function playSequence(seq, duration = 2100) {
    stopPlayback();
    if (reducedQuery.matches) return;
    seq.action.classList.add("is-playing");
    const start = performance.now();
    const tick = (now) => {
      if (activeSequence !== seq || state.view !== "steps" || reducedQuery.matches) return;
      const t = Math.min(1, (now - start) / duration);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      drawSequenceFrame(seq, Math.round(eased * (seq.frames - 1)));
      if (t < 1) {
        playbackFrame = requestAnimationFrame(tick);
      } else {
        playbackFrame = 0;
        seq.action.classList.remove("is-playing");
      }
    };
    drawSequenceFrame(seq, 0);
    playbackFrame = requestAnimationFrame(tick);
  }

  async function prepareActiveSequence() {
    stopPlayback();
    activeSequence = null;
    const token = ++playbackToken;
    const list = eligibleActions();
    const action = activeAction;
    if (state.view !== "steps" || !action || reducedQuery.matches) return;
    const id = action.dataset.sequence;
    const meta = assemblyManifest?.[id];
    if (action.dataset.seqReady !== "true" || !validAssemblyEntry(meta)) return;
    const index = list.indexOf(action);
    const next = list.slice(index + 1).find((candidate) => candidate.dataset.seqReady === "true");
    const keep = new Set([id]);
    if (next) keep.add(next.dataset.sequence);
    evictSequences(keep);
    action.dataset.loading = "true";
    try {
      const paintFirst = (firstBitmap, bounds) => {
        if (token !== playbackToken || state.view !== "steps" || activeAction !== action) return;
        const canvas = action.querySelector(".tut-canvas");
        canvas.width = bounds.w;
        canvas.height = bounds.h;
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(firstBitmap, bounds.x, bounds.y, bounds.w, bounds.h, 0, 0, canvas.width, canvas.height);
        action.dataset.loading = "false";
      };
      const data = await loadSequence(id, meta, paintFirst);
      if (token !== playbackToken || state.view !== "steps" || activeAction !== action) return;
      const canvas = action.querySelector(".tut-canvas");
      const slider = action.querySelector("[data-scrub]");
      const seq = { ...data, action, canvas, ctx: canvas.getContext("2d"), slider };
      canvas.width = data.bounds.w;
      canvas.height = data.bounds.h;
      activeSequence = seq;
      action.dataset.loading = "false";
      drawSequenceFrame(seq, 0);
      playSequence(seq);
      if (next) loadSequence(next.dataset.sequence, assemblyManifest[next.dataset.sequence]).catch(() => {});
    } catch {
      if (token === playbackToken) action.dataset.loading = "false";
    }
  }

  async function fetchAssemblyManifest() {
    try {
      const response = await fetch(new URL("manifest.json", assembleBase), { cache: "no-store" });
      if (!response.ok) throw new Error("Manifest " + response.status);
      const data = await response.json();
      assemblyManifest = data;
      setupSequences(data);
      bindPlaybackControls();
    } catch {
      assemblyManifest = null;
      actions.filter((action) => action.dataset.sequence).forEach((action) => { action.dataset.seqReady = "false"; });
    }
    if (state.view === "steps") prepareActiveSequence();
  }

  function bindPlaybackControls() {
    actions.forEach((action) => {
      const replay = action.querySelector("[data-replay]");
      const slider = action.querySelector("[data-scrub]");
      if (!replay || !slider) return;
      replay.addEventListener("click", () => {
        if (activeSequence?.action === action) playSequence(activeSequence);
      });
      const interrupt = () => stopPlayback();
      slider.addEventListener("pointerdown", interrupt);
      slider.addEventListener("keydown", interrupt);
      slider.addEventListener("input", () => {
        stopPlayback();
        if (activeSequence?.action === action) {
          drawSequenceFrame(activeSequence, Number(slider.value));
        } else {
          const seq = activeSequence;
          if (!seq) {
            // A drag before decode finishes cancels autoplay; the seated frame
            // will show until the visitor presses Replay.
            playbackToken += 1;
            action.dataset.loading = "false";
            prepareAfterScrub(action, Number(slider.value));
          }
        }
      });
    });
  }

  async function prepareAfterScrub(action, requestedIndex) {
    const meta = assemblyManifest?.[action.dataset.sequence];
    if (!validAssemblyEntry(meta)) return;
    try {
      const data = await loadSequence(action.dataset.sequence, meta);
      if (activeAction !== action || state.view !== "steps") return;
      const canvas = action.querySelector(".tut-canvas");
      canvas.width = data.bounds.w;
      canvas.height = data.bounds.h;
      const seq = { ...data, action, canvas, ctx: canvas.getContext("2d"), slider: action.querySelector("[data-scrub]") };
      activeSequence = seq;
      drawSequenceFrame(seq, requestedIndex);
    } catch { /* fallback remains */ }
  }


  function animateAction(action, direction = 0) {
    if (!action || reducedQuery.matches || typeof action.animate !== "function") return;
    slideAnimation?.cancel();
    const dx = direction > 0 ? 32 : direction < 0 ? -32 : 0;
    const dy = direction === 0 ? 10 : 0;
    const animation = action.animate([
      { opacity: 0, transform: "translate3d(" + dx + "px," + dy + "px,0)" },
      { opacity: 1, transform: "translate3d(0,0,0)" }
    ], { duration: 230, easing: "cubic-bezier(.23,1,.32,1)" });
    slideAnimation = animation;
    animation.finished.catch(() => {}).finally(() => { if (slideAnimation === animation) slideAnimation = null; });
  }

  function announceAction(action) {
    const list = eligibleActions();
    const index = list.indexOf(action);
    say((lang === "es" ? "Paso " : "Step ") + (index + 1) + (lang === "es" ? " de " : " of ") + list.length + ": " + titleOf(action));
  }

  function navigateTo(index, direction = 0) {
    const list = eligibleActions();
    if (state.view !== "steps") return;
    const bounded = Math.max(0, Math.min(list.length - 1, index));
    const next = list[bounded];
    if (!next || next === activeAction) return;
    activeAction = next;
    state.step = next.dataset.action;
    rememberStep();
    updateUrl();
    renderAll();
    animateAction(next, direction);
    prepareActiveSequence();
    announceAction(next);
  }

  function changeDevice(device) {
    if (device !== "tag" && device !== "receiver") return;
    if (state.device === device) return;
    stopPlayback(); playbackToken += 1; evictSequences(new Set()); activeSequence = null;
    state.device = device;
    state.route = "full";
    state.fw = null;
    state.step = null;
    activeAction = restoreStep();
    state.step = activeAction?.dataset.action || null;
    rememberStep(); updateUrl(); renderAll();
    if (state.view === "steps") { animateAction(activeAction, 0); prepareActiveSequence(); announceAction(activeAction); }
  }

  function changeRoute(route) {
    if (!TAG_ROUTES.includes(route) || state.device !== "tag" || state.route === route) return;
    stopPlayback(); playbackToken += 1; evictSequences(new Set()); activeSequence = null;
    state.route = route;
    state.step = null;
    activeAction = restoreStep();
    state.step = activeAction?.dataset.action || null;
    rememberStep(); updateUrl(); renderAll();
    if (state.view === "steps") { animateAction(activeAction, 0); prepareActiveSequence(); announceAction(activeAction); }
  }

  function changeView(view) {
    const nextView = view === "guide" ? "guide" : "steps";
    if (state.view === nextView) return;
    state.view = nextView;
    state.step = activeAction?.dataset.action || null;
    rememberStep(); updateUrl(); renderAll();
    if (nextView === "steps") {
      animateAction(activeAction, 0);
      prepareActiveSequence();
      announceAction(activeAction);
    } else {
      stopPlayback(); playbackToken += 1; slideAnimation?.cancel(); evictSequences(new Set()); activeSequence = null;
      requestAnimationFrame(() => activeAction?.scrollIntoView({ block: "start", behavior: reducedQuery.matches ? "auto" : "smooth" }));
    }
  }

  deviceButtons.forEach((button) => button.addEventListener("click", () => changeDevice(button.dataset.deviceChoice)));
  deviceSelect?.addEventListener("change", () => changeDevice(deviceSelect.value));
  routeButtons.forEach((button) => button.addEventListener("click", () => changeRoute(button.dataset.routeChoice)));
  routeSelect?.addEventListener("change", () => changeRoute(routeSelect.value));
  viewButtons.forEach((button) => button.addEventListener("click", () => changeView(button.dataset.viewChoice)));
  prevButton?.addEventListener("click", () => navigateTo(eligibleActions().indexOf(activeAction) - 1, -1));
  nextButton?.addEventListener("click", () => navigateTo(eligibleActions().indexOf(activeAction) + 1, 1));

  actions.forEach((action) => {
    const check = action.querySelector("[data-check-action]");
    check?.addEventListener("change", () => {
      stored.completed ||= {};
      const done = new Set(stored.completed[scopeKey()] || []);
      if (check.checked) done.add(action.dataset.action); else done.delete(action.dataset.action);
      stored.completed[scopeKey()] = [...done];
      saveStore();
      renderProgress();
      say(check.checked
        ? (lang === "es" ? "Comprobación marcada. " : "Check marked complete. ") + completed().size + " / " + eligibleActions().length
        : (lang === "es" ? "Comprobación desmarcada." : "Check cleared."));
    });
  });

  root.querySelectorAll("[data-reset-progress]").forEach((button) => button.addEventListener("click", () => {
    if (stored.completed) delete stored.completed[scopeKey()];
    if (stored.last) delete stored.last[scopeKey()];
    saveStore();
    renderProgress();
    say(lang === "es" ? "Progreso de esta ruta restablecido." : "Progress for this route was reset.");
  }));

  // Arrow keys navigate unless a form control or open dialog needs them.
  document.addEventListener("keydown", (event) => {
    if (state.view !== "steps" || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
    if (document.querySelector("dialog[open]")) return;
    if (event.target.closest("input, textarea, select, [contenteditable=true]")) return;
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const index = eligibleActions().indexOf(activeAction);
    if (event.key === "ArrowRight") navigateTo(index + 1, 1); else navigateTo(index - 1, -1);
    event.preventDefault();
  });

  // Touch swipe follows the finger a little, then advances in that direction.
  const stage = root.querySelector("[data-stage]");
  let swipe = null;
  stage?.addEventListener("pointerdown", (event) => {
    if (state.view !== "steps" || event.pointerType === "mouse") return;
    if (event.target.closest("input, button, a, summary, select, textarea, label")) return;
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, horizontal: false };
    stage.setPointerCapture?.(event.pointerId);
  });
  stage?.addEventListener("pointermove", (event) => {
    if (!swipe || event.pointerId !== swipe.id || !activeAction) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe.dx = dx;
    if (!swipe.horizontal && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) swipe.horizontal = true;
    if (swipe.horizontal) {
      activeAction.style.transform = "translateX(" + (dx * 0.32) + "px)";
      activeAction.style.opacity = String(1 - Math.min(Math.abs(dx) / 900, 0.12));
    }
  });
  function endSwipe(event) {
    if (!swipe || event.pointerId !== swipe.id) return;
    const finished = swipe;
    swipe = null;
    if (activeAction) { activeAction.style.transform = ""; activeAction.style.opacity = ""; }
    if (!finished.horizontal || Math.abs(finished.dx) < 56) return;
    const index = eligibleActions().indexOf(activeAction);
    if (finished.dx < 0) navigateTo(index + 1, 1); else navigateTo(index - 1, -1);
  }
  stage?.addEventListener("pointerup", endSwipe);
  stage?.addEventListener("pointercancel", endSwipe);

  function handleReducedMotionChange() {
    document.documentElement.classList.toggle("tut-reduce", reducedQuery.matches);
    if (reducedQuery.matches) {
      stopPlayback();
      activeSequence = null;
      activeAction?.classList.remove("is-playing");
    } else if (state.view === "steps") {
      prepareActiveSequence();
    }
  }
  document.documentElement.classList.toggle("tut-reduce", reducedQuery.matches);
  reducedQuery.addEventListener?.("change", handleReducedMotionChange);


  const fwButtons = [...root.querySelectorAll("[data-fw-choice]")];
  const fwResult = root.querySelector("[data-fw-result]");
  const fwVersion = root.querySelector("[data-fw-version]");
  const fwNote = root.querySelector("[data-fw-note]");
  const fwError = root.querySelector("[data-fw-error]");
  const fwLink = root.querySelector("[data-fw-download]");
  const fwBase = new URL(root.dataset.firmwareBase || "/firmware/", location.href);
  const subject = root.querySelector("[data-report-subject]");
  const fields = {
    expected: root.querySelector("[data-report-expected]"),
    observed: root.querySelector("[data-report-observed]"),
    environment: root.querySelector("[data-report-environment]"),
    measurements: root.querySelector("[data-report-measurements]"),
    evidence: root.querySelector("[data-report-evidence]"),
  };
  const preview = root.querySelector("[data-report-preview]");
  const openDraft = root.querySelector("[data-open-draft]");
  const copyDraft = root.querySelector("[data-copy-draft]");
  const searchDraft = root.querySelector("[data-search-draft]");
  const copyStatus = root.querySelector("[data-copy-status]");
  let reportKind = "problem";
  let taskId = "footprint";

  function currentFirmware() { return state.fw || defaultFirmware(state.device); }

  function renderFirmware() {
    const kind = currentFirmware();
    fwButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.fwChoice === kind)));
    root.querySelectorAll("[data-fw-instructions]").forEach((panel) => { panel.hidden = panel.dataset.fwInstructions !== kind; });
    if (!fwResult || !fwLink) return;
    fwResult.dataset.state = manifestStatus;
    fwError.textContent = "";
    if (manifestStatus === "loading") {
      fwNote.textContent = lang === "es" ? "Comprobando el manifiesto…" : "Checking the manifest…";
      fwLink.hidden = true;
      return;
    }
    if (manifestStatus === "error") {
      root.querySelectorAll("[data-fw-instructions]").forEach((panel) => { panel.hidden = true; });
      fwError.hidden = false;
      fwError.append(lang === "es" ? "No se pudo leer latest.json. Abre los archivos publicados en GitHub y comprueba tu placa. No se eligió otro archivo. " : "latest.json could not be read. Open the files on GitHub and check your board. No other file was selected. ");
      const link = document.createElement("a");
      link.href = repo + "/tree/main/site/firmware";
      link.textContent = lang === "es" ? "Ver firmware en GitHub" : "View firmware on GitHub";
      fwError.append(link);
      fwNote.textContent = lang === "es" ? "Descarga no confirmada" : "Download not verified";
      fwLink.hidden = true;
      return;
    }
    const desc = firmwareDescriptor(manifest, kind);
    if (!desc.ok) {
      root.querySelectorAll("[data-fw-instructions]").forEach((panel) => { panel.hidden = true; });
      fwError.hidden = false;
      fwError.append(lang === "es" ? "El manifiesto no ofrece un archivo válido para esta placa. Revisa la incidencia. No se eligió otro archivo. " : "The manifest has no valid file for this board. Check the issue. No other file was selected. ");
      const link = document.createElement("a");
      link.href = repo + "/blob/main/site/firmware/latest.json";
      link.textContent = "latest.json";
      fwError.append(link);
      fwNote.textContent = lang === "es" ? "Archivo no disponible" : "File not available";
      fwLink.hidden = true;
      return;
    }
    fwError.hidden = true;
    fwLink.hidden = false;
    fwLink.href = new URL(desc.file, fwBase).href;
    fwLink.download = desc.file;
    fwLink.textContent = (lang === "es" ? "Descargar " : "Download ") + desc.file;
    fwVersion.textContent = desc.version ? (lang === "es" ? "Versión " : "Version ") + desc.version : (lang === "es" ? "Versión no indicada" : "Version not listed");
    fwNote.textContent = lang === "es" ? "Archivo resuelto desde el manifiesto publicado." : "File resolved from the published manifest.";
    root.querySelectorAll("[data-fw-file]").forEach((node) => { node.textContent = desc.file; });
  }

  async function fetchFirmwareManifest() {
    try {
      const response = await fetch(new URL("latest.json", fwBase), { cache: "no-store" });
      if (!response.ok) throw new Error("HTTP " + response.status);
      manifest = await response.json();
      manifestStatus = "ready";
    } catch { manifestStatus = "error"; }
    renderFirmware();
    updateDraft();
  }

  fwButtons.forEach((button) => button.addEventListener("click", () => {
    state.fw = button.dataset.fwChoice;
    if (state.step) updateUrl();
    renderFirmware();
    say(lang === "es" ? "Archivo de firmware actualizado." : "Firmware file updated.");
  }));

  function openDialog(dialog, clearHash = false) {
    if (!dialog) return;
    if (!dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", "");
    }
    if (clearHash) history.replaceState(null, "", location.pathname + location.search);
  }
  function closeDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === "function") dialog.close(); else dialog.removeAttribute("open");
  }
  root.querySelectorAll("[data-close-dialog]").forEach((button) => button.addEventListener("click", () => closeDialog(button.closest("dialog"))));
  [fwDialog, collabDialog].forEach((dialog) => dialog?.addEventListener("click", (event) => { if (event.target === dialog) closeDialog(dialog); }));
  root.querySelectorAll("[data-open-firmware]").forEach((button) => button.addEventListener("click", () => { renderFirmware(); openDialog(fwDialog); }));
  root.querySelectorAll("[data-open-collab]").forEach((button) => button.addEventListener("click", () => {
    if (!reportAction) reportAction = activeAction;
    updateDraft();
    openDialog(collabDialog);
  }));

  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("a[href]");
    if (!link) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || url.pathname !== location.pathname) return;
    if (url.hash === "#firmware") {
      event.preventDefault();
      renderFirmware();
      openDialog(fwDialog, Boolean(location.hash));
    } else if (url.hash === "#collaborate" || url.hash === "#report") {
      event.preventDefault();
      if (url.hash === "#report") { if (subject) subject.value = "problem"; updateDraft(); }
      openDialog(collabDialog, Boolean(location.hash));
      if (url.hash === "#report") setDialogFocus();
    }
  });

  function subjectContext() {
    const isTask = reportKind === "task";
    const fw = firmwareDescriptor(manifest, currentFirmware());
    const title = isTask ? TASKS[taskId]?.title[lang] : titleOf(reportAction || activeAction);
    return {
      lang, kind: reportKind, taskId,
      device: state.device, route: state.route,
      stepTitle: title || (lang === "es" ? "Consulta general de la guía" : "General guide question"),
      firmwareFile: fw.ok ? fw.file : null,
      fields: {
        expected: fields.expected?.value,
        observed: fields.observed?.value,
        environment: fields.environment?.value,
        measurements: fields.measurements?.value,
        evidence: fields.evidence?.value,
      },
    };
  }

  function updateDraft() {
    if (!subject) return;
    reportKind = subject.value.startsWith("task:") ? "task" : "problem";
    taskId = subject.value.startsWith("task:") ? subject.value.slice(5) : "footprint";
    const draft = issueDraft(subjectContext());
    if (preview) preview.textContent = draft.title + "\n\n" + draft.body;
    if (openDraft) openDraft.href = githubIssueUrl(repo, draft);
    const query = [state.device === "tag" ? "tag" : "receiver", reportAction?.dataset.group || "", reportKind === "task" ? taskId : "problem"].filter(Boolean).join(" ");
    if (searchDraft) searchDraft.href = githubSearchUrl(repo, query);
    if (copyStatus) copyStatus.textContent = "";
  }

  function setDialogFocus() {
    setTimeout(() => {
      const report = root.querySelector("#report");
      report?.scrollIntoView({ block: "start" });
      fields.expected?.focus({ preventScroll: true });
    }, 30);
  }

  subject?.addEventListener("change", updateDraft);
  Object.values(fields).forEach((field) => field?.addEventListener("input", updateDraft));
  root.querySelectorAll("[data-report-action]").forEach((button) => button.addEventListener("click", () => {
    reportAction = button.closest(".tut-action") || activeAction;
    if (subject) subject.value = "problem";
    updateDraft();
    openDialog(collabDialog);
    setDialogFocus();
  }));
  root.querySelectorAll("[data-task]").forEach((button) => button.addEventListener("click", () => {
    reportAction = null;
    if (subject) subject.value = "task:" + button.dataset.task;
    updateDraft();
    openDialog(collabDialog);
    setDialogFocus();
  }));
  copyDraft?.addEventListener("click", async () => {
    const text = preview?.textContent || "";
    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      const scratch = document.createElement("textarea");
      scratch.value = text;
      scratch.setAttribute("readonly", "");
      scratch.style.position = "fixed";
      scratch.style.opacity = "0";
      document.body.append(scratch);
      scratch.select();
      try { copied = document.execCommand("copy"); } catch { copied = false; }
      scratch.remove();
      preview?.focus();
    }
    if (copyStatus) copyStatus.textContent = copied
      ? (lang === "es" ? "Plantilla copiada. Revísala antes de publicarla." : "Template copied. Review it before publishing.")
      : (lang === "es" ? "No se pudo copiar. Selecciona el texto de la vista previa y cópialo." : "Copy failed. Select the preview text and copy it manually.");
  });

  let printView = null;
  window.addEventListener("beforeprint", () => {
    printView = state.view;
    stopPlayback();
    root.dataset.view = "guide";
    const list = eligibleActions();
    actions.forEach((action) => {
      action.hidden = !list.includes(action);
      action.querySelectorAll("[data-route]").forEach((node) => { node.hidden = !node.dataset.route.split(/\s+/).includes(state.route); });
    });
  });
  window.addEventListener("afterprint", () => {
    root.dataset.view = state.view;
    renderActions(eligibleActions());
    if (state.view === "steps") prepareActiveSequence(); else printView = null;
  });
  root.querySelectorAll("[data-print]").forEach((button) => button.addEventListener("click", () => window.print()));

  addEventListener("popstate", () => {
    state = parseTutorialState(location.search, location.hash);
    activeAction = restoreStep();
    renderAll();
    if (state.view === "steps") prepareActiveSequence();
  });


  activeAction = initialActive();
  const explicitStep = state.step !== null || ((incomingStepHash || incomingAnchor) && state.view === "steps" && !dialogHash);
  if (explicitStep && activeAction) {
    state.step = activeAction.dataset.action;
    if (location.search || location.hash) updateUrl();
  }
  renderAll();
  if (rawHash === "firmware") {
    openDialog(fwDialog, true);
  } else if (rawHash === "collaborate" || rawHash === "report") {
    if (rawHash === "report" && subject) subject.value = "problem";
    updateDraft();
    openDialog(collabDialog, true);
    if (rawHash === "report") setDialogFocus();
  }
  fetchFirmwareManifest();
  fetchAssemblyManifest();
}

if (typeof document !== "undefined") initTutorial();



// A parts tray joins the keyboard order only while it really scrolls sideways.
if (typeof document !== "undefined" && typeof ResizeObserver !== "undefined") {
  const trays = new ResizeObserver((entries) => {
    for (const { target } of entries) target.toggleAttribute("tabindex", target.scrollWidth > target.clientWidth + 1);
    for (const { target } of entries) if (target.hasAttribute("tabindex")) target.tabIndex = 0;
  });
  document.querySelectorAll(".tut-tray ul").forEach((list) => trays.observe(list));
}
