import { fileDiary } from "./apiStorage.js";
import { localDiary } from "./browserStorage.js";
import { original, validVolume } from "./volumes.js";

// Select storage at build time. A server failure must never switch the user
// to another diary.
export const isPages = import.meta.env.MODE === "pages";
export const openVolume = (id) => {
  if (!validVolume(id)) throw new Error("Invalid book ID.");
  return isPages
    ? localDiary(id === original ? "joyboy-diary" : "joyboy-diary-" + id)
    : fileDiary(id === original ? "/api/" : "/api/books/" + id + "/");
};
export const embedded = window.parent !== window && new URLSearchParams(location.search).has("volume");
const volumeId = new URLSearchParams(location.search).get("volume");
export const store = openVolume(validVolume(volumeId) ? volumeId : original);

export function report(message) {
  document.getElementById("loading").hidden = true;
  document.getElementById("message").textContent = message;
  document.getElementById("notice").hidden = false;
}

let settings;
let pending = {};
let writing = false;

// Keep synchronous reads for the animation engine. Coalesce keystrokes while a
// request is in flight, and retain unsaved edits if the server stops responding.
async function flush() {
  if (writing || !Object.keys(pending).length) return;
  writing = true;
  const patch = pending;
  pending = {};
  try {
    await store.saveSettings(patch);
  } catch (error) {
    pending = { ...patch, ...pending };
    report("Settings or draft not saved. " + error.message + " Edit again to retry.");
    writing = false;
    return;
  }
  writing = false;
  flush();
}

export const prefs = {
  async settled() {
    while (writing) await new Promise((resolve) => setTimeout(resolve, 25));
    if (Object.keys(pending).length) {
      await flush();
      if (Object.keys(pending).length) return false;
    }
    return true;
  },
  async load() {
    settings = await store.loadSettings();
  },
  get(key, fallback) {
    return settings[key] ?? fallback;
  },
  set(key, value) {
    settings[key] = pending[key] = value;
    flush();
  },
};
window.addEventListener("online", flush);
window.addEventListener("beforeunload", (e) => {
  if (Object.keys(pending).length) e.preventDefault();
});
