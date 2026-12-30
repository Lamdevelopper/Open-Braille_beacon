// SPDX-License-Identifier: GPL-3.0-or-later
import { ObbTag, TYPES } from "./obb-device.js";

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const text = {
  connecting: ["Connecting…", "Conectando…"],
  connected: ["Connected. Version {version}, battery {battery} V.", "Conectada. Versión {version}, pilas {battery} V."],
  locked: ["Connected. This tag has a PIN.", "Conectada. Esta baliza tiene PIN."],
  disconnected: ["The tag disconnected.", "La baliza se desconectó."],
  unlocked: ["Unlocked.", "Desbloqueada."],
  wrongPin: ["Wrong PIN. After 5 mistakes the tag closes setup.", "PIN incorrecto. Tras 5 errores, la baliza cierra la configuración."],
  saved: ["Saved. The light blinked twice.", "Guardado. La luz parpadeó dos veces."],
  updating: ["Updating. Keep the phone close, about 2 minutes…", "Actualizando. Mantén el teléfono cerca, unos 2 minutos…"],
  updated: [
    "Sent. The tag restarts and checks the new version. If it fails, it returns to the old one by itself.",
    "Enviado. La baliza se reinicia y comprueba la versión nueva. Si falla, vuelve sola a la anterior.",
  ],
  noFiles: ["No published version yet", "Aún no hay versión publicada"],
  install: ["Install version {version}", "Instalar la versión {version}"],
  failed: ["It did not work: {reason}", "No funcionó: {reason}"],
};
let tag = null;
let release = null;
let busy = false;

const say = (key, values = {}) =>
  text[key][root.lang === "es" ? 1 : 0].replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");

function status(key, values, isError = false) {
  $("status").textContent = say(key, values);
  $("status").classList.toggle("is-error", isError);
}

function setLanguage(lang) {
  root.lang = lang;
  const selected = $("type").value;
  $("type").replaceChildren(...TYPES.map(([id, en, es]) => new Option(lang === "es" ? es : en, id)));
  $("type").value = selected || "1";
  $("update").textContent = release ? say("install", { version: release.version }) : say("noFiles");
}

async function run(action) {
  if (busy) return;
  busy = true;
  const buttons = [...document.querySelectorAll(".setup-button")];
  buttons.forEach((b) => (b.disabled = true));
  try {
    await action();
  } catch (error) {
    // Closing the device chooser is not a failure
    if (error.name !== "NotFoundError") status("failed", { reason: error.message }, true);
    else $("status").textContent = "";
  } finally {
    busy = false;
    buttons.forEach((b) => (b.disabled = false));
    $("update").disabled = !release;
    $("connect").disabled = !navigator.bluetooth;
  }
}

async function showTag() {
  const [info, config] = [await tag.readInfo(), await tag.readConfig()];
  $("type").value = config.type;
  $("tag-id").value = config.tagId;
  $("site").value = config.site;
  $("zone").value = config.zone;
  $("interval").value = config.intervalMs;
  $("rssi").value = config.rssi1m;
  tag.pair = config.pair;
  $("unlock").hidden = !info.pinSet;
  $("air-update").hidden = !tag.canUpdate;
  $("usb-update").hidden = tag.canUpdate;
  $("connected").hidden = false;
  status(info.pinSet ? "locked" : "connected", { version: info.version, battery: (info.batteryMv / 1000).toFixed(1) });
}

$("connect").addEventListener("click", () =>
  run(async () => {
    tag = await ObbTag.choose();
    status("connecting");
    tag.device.addEventListener("gattserverdisconnected", () => {
      $("connected").hidden = true;
      if (!busy) status("disconnected");
    });
    await tag.connect();
    await showTag();
  }),
);

$("unlock").addEventListener("submit", (event) => {
  event.preventDefault();
  run(async () => {
    try {
      await tag.unlock(Number($("pin").value));
    } catch {
      status("wrongPin", {}, true);
      return;
    }
    $("unlock").hidden = true;
    status("unlocked");
  });
});

$("settings").addEventListener("submit", (event) => {
  event.preventDefault();
  run(async () => {
    await tag.writeConfig({
      type: Number($("type").value),
      tagId: Number($("tag-id").value),
      site: Number($("site").value),
      zone: Number($("zone").value),
      pair: tag.pair ?? 0,
      intervalMs: Number($("interval").value),
      rssi1m: Number($("rssi").value),
    });
    if ($("new-pin").value !== "") {
      await tag.changePin(Number($("new-pin").value));
      $("new-pin").value = "";
    }
    status("saved");
  });
});

async function install(bytes) {
  status("updating");
  $("progress").hidden = false;
  try {
    await tag.update(bytes, (part) => ($("progress").value = part));
    status("updated");
  } finally {
    $("progress").hidden = true;
  }
}

$("update").addEventListener("click", () =>
  run(async () => {
    const reply = await fetch(`firmware/${release.tagUpdate}`);
    if (!reply.ok) throw new Error(`HTTP ${reply.status}`);
    await install(new Uint8Array(await reply.arrayBuffer()));
  }),
);

$("file").addEventListener("change", () =>
  run(async () => {
    const [file] = $("file").files;
    $("file").value = "";
    if (file) await install(new Uint8Array(await file.arrayBuffer()));
  }),
);

$("language").addEventListener("click", () => setLanguage(root.lang === "es" ? "en" : "es"));

$("unsupported").hidden = Boolean(navigator.bluetooth);
$("connect").disabled = !navigator.bluetooth;
$("update").disabled = true;
setLanguage(navigator.language.startsWith("es") ? "es" : "en");

try {
  const reply = await fetch("firmware/latest.json");
  if (reply.ok) {
    release = await reply.json();
    $("receiver-file").href = `firmware/${release.receiver}`;
    $("xiao-tag-file").href = `firmware/${release.tagXiao}`;
    $("tag-file").href = `firmware/${release.tagFull}`;
    $("update").disabled = false;
    setLanguage(root.lang);
  }
} catch {
  // Offline: installing from a file still works
}
