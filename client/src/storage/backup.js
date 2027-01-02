import { store } from "./index.js";

const dataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

async function picture(win, source = store) {
  const blob = await source.blob(win);
  return blob ? dataUrl(blob) : null;
}

export async function backup(source = store, title = "joyboy") {
  const wins = await source.list();
  if (!wins.length) return "No entries to back up yet";
  const out = { app: "little-wins-artifact", version: 1, exported: new Date().toISOString(), wins: [] };
  for (const win of wins) {
    const { createdAt, kind, text } = win;
    out.wins.push({ createdAt, kind, text, side: win.side, image: await picture(win, source) });
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: "application/json" }));
  a.download = title.replace(/[^a-z0-9 -]/gi, "_") + "-backup-" + out.exported.slice(0, 10) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return "backup download started";
}

export async function restore(file) {
  const data = JSON.parse(await file.text());
  if (data?.app !== "little-wins-artifact" || data.version !== 1 || !Array.isArray(data.wins)) {
    throw new Error("Choose a Joyboy version 1 backup.");
  }
  const wins = await store.list();
  let added = 0;
  for (const [i, entry] of data.wins.entries()) {
    try {
      const { kind, text, createdAt, image, side } = entry;
      if (
        !["note", "screenshot"].includes(kind) ||
        (side !== undefined && !["left", "right"].includes(side)) ||
        typeof text !== "string" ||
        new Date(createdAt).toISOString() !== createdAt ||
        (kind === "screenshot" ? !/^data:image\/png;base64,[a-z0-9+/]+=*$/i.test(image) : image !== null)
      ) {
        throw new Error("Invalid backup entry.");
      }
      let duplicate = false;
      for (const win of wins) {
        if (
          win.createdAt === createdAt &&
          win.kind === kind &&
          win.text === text &&
          (side ?? "left") === (win.side ?? "left") &&
          (await picture(win)) === image
        ) {
          duplicate = true;
          break;
        }
      }
      if (duplicate) continue;
      const blob = image ? await (await fetch(image)).blob() : null;
      wins.push(await store.add({ kind, text, createdAt, side, blob }));
      added++;
    } catch (error) {
      throw new Error(`Stopped at entry ${i + 1} after restoring ${added}. ${error.message}`);
    }
  }
  return added ? `Restored ${added} ${added === 1 ? "entry" : "entries"}` : "These entries are already here";
}
