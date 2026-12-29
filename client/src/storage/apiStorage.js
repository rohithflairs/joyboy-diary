// Any picture a browser can decode becomes a PNG, at most 2600 px on its long side.
export async function toPng(blob) {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, 2600 / Math.max(bmp.width, bmp.height));
  if (k === 1 && blob.type === "image/png") {
    // already what we keep: no need to draw and encode it again
    const same = { png: blob.slice(0, blob.size, "image/png"), width: bmp.width, height: bmp.height };
    bmp.close?.();
    return same;
  }
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  const png = await new Promise((r) => c.toBlob(r, "image/png"));
  if (!png) throw new Error("could not read that picture");
  return { png, width: c.width, height: c.height };
}

export function report(message) {
  document.getElementById("message").textContent = message;
  document.getElementById("notice").hidden = false;
}

async function request(path, options = {}) {
  const response = await fetch("/api/" + path, options);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error || "Diary server unavailable (" + response.status + ").");
  }
  if (response.status === 204) return;
  if (path.endsWith("/image")) return response.blob();
  return response.json();
}

const json = (method, data) => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});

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
  const options = json("PUT", patch);
  try {
    await request("settings", { ...options, keepalive: options.body.length < 12000 });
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
  async load() {
    settings = await request("settings");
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

const pathFor = (win) => "wins/" + encodeURIComponent(win.id);
export const apiStorage = {
  kind: "files",
  list: () => request("wins"),
  async add({ kind, text = "", blob, createdAt, example }) {
    const body = new FormData();
    body.set("kind", kind);
    body.set("text", text);
    if (createdAt) body.set("createdAt", createdAt);
    if (example) body.set("example", "true");
    if (blob) {
      const { png } = await toPng(blob);
      body.set("image", png, "picture.png");
    }
    return request("wins", { method: "POST", body });
  },
  async update(win, patch) {
    const saved = await request(pathFor(win), json("PATCH", patch));
    return Object.assign(win, saved);
  },
  remove: (win) => request(pathFor(win), { method: "DELETE" }),
  url: async (win) => (win.image ? "/api/" + pathFor(win) + "/image" : null),
  blob: async (win) => (win.image ? request(pathFor(win) + "/image") : null),
};
