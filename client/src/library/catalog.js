import { openVolume, isPages } from "../storage/index.js";
import { original, validShelf } from "../storage/volumes.js";
import { backup } from "../storage/backup.js";

const catalog = openVolume(original);
export const defaults = {
  name: "Joyboy",
  cover: "black",
  lettering: "classic",
  bookmark: "claret",
  rule: "dots",
};
async function useVolume(id, action) {
  const source = openVolume(id);
  try {
    const settings = await source.loadSettings();
    return await action(source, settings);
  } finally {
    source.close?.();
  }
}

async function order() {
  const { shelf = [original] } = await catalog.loadSettings();
  if (!validShelf(shelf))
    throw new Error("The library index is damaged. Your books have been left untouched.");
  return shelf;
}
export async function readShelf() {
  const ids = await order();
  return Promise.all(
    ids.map((id) =>
      useVolume(id, (_, settings) => {
        const { name, cover, lettering, bookmark, rule } = { ...defaults, ...settings };
        return { id, name: name || defaults.name, cover, lettering, bookmark, rule };
      }),
    ),
  );
}

export const exportBook = (book) => useVolume(book.id, (source) => backup(source, book.name));
export async function changeShelf(books, action) {
  async function commit() {
    const ids = await order();
    if (JSON.stringify(ids) !== JSON.stringify(books.map((b) => b.id)))
      throw new Error("The shelf changed in another window. Reload before editing.");
    const { type, id, details } = action;
    if (type !== "create" && !ids.includes(id)) throw new Error("Book not found.");
    if (type === "create") {
      const key = crypto.randomUUID();
      await useVolume(key, (s) => s.saveSettings({ ...details, welcomed: true, example: "cleared" }));
      ids.push(key);
    } else if (type === "edit") {
      await useVolume(id, (s) => s.saveSettings(details));
    } else if (type === "move") {
      ids.splice(ids.indexOf(id), 1);
      ids.splice(action.to, 0, id);
    } else if (type === "remove") {
      ids.splice(ids.indexOf(id), 1);
    } else throw new Error("Unknown library action.");
    if (type !== "edit") await catalog.saveSettings({ shelf: ids });
    if (type === "remove") {
      try {
        await useVolume(id, async (s) => {
          if (isPages) return s.erase(id === original);
          for (const entry of await s.list()) await s.remove(entry);
          await s.saveSettings({ draft: null, example: "cleared" });
        });
      } catch (error) {
        await catalog.saveSettings({ shelf: books.map((b) => b.id) });
        throw error;
      }
    }
    return readShelf();
  }
  return navigator.locks ? navigator.locks.request("joyboy-shelf", commit) : commit();
}
