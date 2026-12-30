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
    : (lang === "es" ? "[Prueba] " : "[Build test] ") + (device === "tag" ? "Baliza" : "Receptor") + " " + (device === "tag" ? "0.3" : "0.1") + " · " + stepLabel;
  const headings = lang === "es"
    ? ["Contexto automático de la guía", "Dispositivo", "Revisión", "Método de fabricación", "Firmware seleccionado en la guía", "Tipo de informe", "Operación o tarea", "Condiciones y resultado", "Qué intentaba hacer", "Qué ocurrió o qué encontré", "Mediciones", "Evidencia", "Comprobaciones antes de enviar"]
    : ["Automatic guide context", "Device", "Revision", "Fabrication method", "Firmware selected in the guide", "Report type", "Operation or task", "Conditions and result", "What I was trying to do", "What happened or what I found", "Measurements", "Evidence", "Checks before submitting"];
  const fields = context.fields || {};
  const firmware = cleanLine(context.firmwareFile, lang === "es" ? "Sin archivo indicado" : "No file selected");
  const sections = [
    "# " + headings[0],
    "- " + headings[1] + ": " + (device === "tag" ? (lang === "es" ? "Baliza Raytac" : "Raytac wall tag") : (lang === "es" ? "Clip con XIAO" : "XIAO receiver clip")),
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
        const number = pad(list.indexOf(action) + 1);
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
    localizeLink();
  }


  const assembleBase = new URL(root.dataset.assemblyBase || "/assets/assembly/", location.href);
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

  function loadSequence(id, meta) {
    const cached = sequenceCache.get(id);
    if (cached) return cached.promise;
    const entry = { discard: false, data: null, promise: null };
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
      const bitmaps = await Promise.all(jobs);
      if (entry.discard) {
        bitmaps.forEach((bitmap) => bitmap.close?.());
        throw new Error("Sequence no longer needed");
      }
      const data = { id, bitmaps, frames: bitmaps.length, width: meta.width, height: meta.height };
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
    const poster = document.createElement("img");
    poster.className = "tut-poster";
    poster.loading = "lazy";
    poster.decoding = "async";
    poster.alt = alt;
    poster.src = new URL(id + "/" + pad(meta.frames - 1) + ".webp", assembleBase).href;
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
      img.src = new URL(id + "/" + pad(index) + ".webp", assembleBase).href;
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
    visual.append(canvas, poster, stills, controls, loading);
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
    seq.ctx.clearRect(0, 0, seq.canvas.width, seq.canvas.height);
    seq.ctx.drawImage(seq.bitmaps[bounded], 0, 0, seq.canvas.width, seq.canvas.height);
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
    const meta = manifest?.[id];
    if (action.dataset.seqReady !== "true" || !validAssemblyEntry(meta)) return;
    const index = list.indexOf(action);
    const next = list.slice(index + 1).find((candidate) => candidate.dataset.seqReady === "true");
    const keep = new Set([id]);
    if (next) keep.add(next.dataset.sequence);
    evictSequences(keep);
    action.dataset.loading = "true";
    try {
      const data = await loadSequence(id, meta);
      if (token !== playbackToken || state.view !== "steps" || activeAction !== action) return;
      const canvas = action.querySelector(".tut-canvas");
      const slider = action.querySelector("[data-scrub]");
      const seq = { ...data, action, canvas, ctx: canvas.getContext("2d"), slider };
      activeSequence = seq;
      action.dataset.loading = "false";
      drawSequenceFrame(seq, data.frames - 1);
      playSequence(seq);
      if (next) loadSequence(next.dataset.sequence, manifest[next.dataset.sequence]).catch(() => {});
    } catch {
      if (token === playbackToken) action.dataset.loading = "false";
    }
  }

  async function fetchAssemblyManifest() {
    try {
      const response = await fetch(new URL("manifest.json", assembleBase), { cache: "no-store" });
      if (!response.ok) throw new Error("Manifest " + response.status);
      const data = await response.json();
      setupSequences(data);
    } catch {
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
    const meta = manifest?.[action.dataset.sequence];
    if (!validAssemblyEntry(meta)) return;
    try {
      const data = await loadSequence(action.dataset.sequence, meta);
      if (activeAction !== action || state.view !== "steps") return;
      const seq = { ...data, action, canvas: action.querySelector(".tut-canvas"), ctx: action.querySelector(".tut-canvas").getContext("2d"), slider: action.querySelector("[data-scrub]") };
      activeSequence = seq;
      drawSequenceFrame(seq, requestedIndex);
    } catch { /* fallback remains */ }
  }

