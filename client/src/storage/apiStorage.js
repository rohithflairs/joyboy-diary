import { toPng } from "./toPng.js";

export function fileDiary(prefix) {
  async function request(path, options = {}) {
    const response = await fetch(prefix + path, options);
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

  const pathFor = (win) => "wins/" + encodeURIComponent(win.id);
  return {
    kind: "files",
    loadSettings: () => request("settings"),
    saveSettings(patch) {
      const options = json("PUT", patch);
      return request("settings", { ...options, keepalive: options.body.length < 12000 });
    },
    list: () => request("wins"),
    async add({ kind, text = "", blob, createdAt, example, side }) {
      const body = new FormData();
      body.set("kind", kind);
      body.set("text", text);
      if (createdAt) body.set("createdAt", createdAt);
      if (side) body.set("side", side);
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
    url: async (win) => (win.image ? prefix + pathFor(win) + "/image" : null),
    blob: async (win) => (win.image ? request(pathFor(win) + "/image") : null),
  };
}
