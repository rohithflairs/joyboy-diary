import { openDB } from "idb";
import { toPng } from "./toPng.js";

export function localDiary(databaseName) {
  let db;
  const urls = new Map();

  // Resolve writes only once the whole transaction commits, including the PNG.
  async function write(stores, operation) {
    const tx = db.transaction(stores, "readwrite");
    try {
      const result = await operation(tx);
      await tx.done;
      return result;
    } catch (error) {
      try {
        tx.abort();
      } catch {
        /* The browser may already have aborted it. */
      }
      await tx.done.catch(() => {});
      throw error;
    }
  }

  async function blob(win) {
    if (!win.image) return null;
    const png = await db.get("pictures", win.id);
    if (!png) throw new Error("Picture missing from this browser.");
    return png;
  }

  return {
    close() {
      db?.close();
    },
    erase(keepIndex) {
      return write(["settings", "wins", "pictures"], async (tx) => {
        const settings = tx.objectStore("settings");
        const { shelf } = (await settings.get("diary")) ?? {};
        await tx.objectStore("wins").clear();
        await tx.objectStore("pictures").clear();
        await settings.put(keepIndex ? { shelf, example: "cleared" } : {}, "diary");
      });
    },
    kind: "browser",
    async loadSettings() {
      db ??= await openDB(databaseName, 1, {
        upgrade(database) {
          database.createObjectStore("settings");
          database.createObjectStore("wins", { keyPath: "id" }).createIndex("date", "createdAt");
          database.createObjectStore("pictures");
        },
      });
      return (await db.get("settings", "diary")) ?? {};
    },
    saveSettings(patch) {
      return write("settings", async ({ store }) => {
        const settings = await store.get("diary");
        await store.put({ ...settings, ...patch }, "diary");
      });
    },
    list: () => db.getAllFromIndex("wins", "date"),
    async add({ kind, text = "", createdAt = new Date().toISOString(), blob, example, side }) {
      if (
        !["note", "screenshot"].includes(kind) ||
        (kind === "screenshot") !== Boolean(blob) ||
        typeof text !== "string" ||
        text.length > 100000 ||
        (side !== undefined && !["left", "right"].includes(side)) ||
        (!blob && !text.trim()) ||
        new Date(createdAt).toISOString() !== createdAt
      ) {
        throw new Error("Invalid diary entry.");
      }
      const picture = blob ? await toPng(blob) : null;
      const id = crypto.randomUUID();
      const win = { id, kind, text, createdAt, image: null };
      if (side) win.side = side;
      if (picture) {
        win.image = id + ".png";
        win.width = picture.width;
        win.height = picture.height;
      }
      return write(["wins", "pictures", "settings"], async (tx) => {
        const wins = tx.objectStore("wins");
        if (example) {
          const settings = tx.objectStore("settings");
          const previous = await settings.get("diary");
          if (previous?.example || (await wins.count())) return null;
          await settings.put({ ...previous, example: id }, "diary");
        }
        await wins.add(win);
        if (picture) await tx.objectStore("pictures").add(picture.png, id);
        return win;
      });
    },
    async update(win, patch) {
      const saved = await write("wins", async ({ store }) => {
        const previous = await store.get(win.id);
        if (!previous) throw new Error("This entry was removed. Reload your diary.");
        const changed = { ...previous, ...patch };
        await store.put(changed);
        return changed;
      });
      return Object.assign(win, saved);
    },
    async remove(win) {
      await write(["wins", "pictures"], async (tx) => {
        await tx.objectStore("wins").delete(win.id);
        if (win.image) await tx.objectStore("pictures").delete(win.id);
      });
      if (urls.has(win.id)) URL.revokeObjectURL(urls.get(win.id));
      urls.delete(win.id);
    },
    async url(win) {
      if (!win.image) return null;
      if (!urls.has(win.id)) {
        const png = await blob(win);
        if (!urls.has(win.id)) urls.set(win.id, URL.createObjectURL(png));
      }
      return urls.get(win.id);
    },
    blob,
  };
}
