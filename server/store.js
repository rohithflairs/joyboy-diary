import { validShelf, bookmarks, lettering } from "../client/src/storage/volumes.js";
import { mkdir, readFile, readdir, rename, rm, writeFile, lstat } from "node:fs/promises";
import { basename, join } from "node:path";
import { randomBytes, randomUUID } from "node:crypto";
import { PNG } from "pngjs";

export const problem = (status, message) => Object.assign(new Error(message), { status });
const check = (condition, message) => {
  if (!condition) throw problem(400, message);
};
const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const string = (value, max) => typeof value === "string" && value.length <= max;
const validId = (id) => typeof id === "string" && /^[a-z0-9]+-[a-z0-9]{6}$/.test(id);
function validDate(value) {
  return (
    typeof value === "string" &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value
  );
}

const settingsRules = {
  shelf: validShelf,
  bookmark: v => bookmarks.includes(v),
  lettering: v => lettering.includes(v),
  name: (v) => string(v, 28),
  cover: (v) => ["black", "navy", "red", "green", "tan"].includes(v),
  rule: (v) => ["dots", "lines", "grid", "plain"].includes(v),
  hand: (v) => string(v, 80) && /^[\w -]+$/.test(v),
  font: (v) => v === null || (string(v, 2000200) && /^data:[^,]*;base64,[a-z0-9+/]+=*$/i.test(v)),
  size: (v) => ["small", "medium", "large"].includes(v),
  pos: (v) => record(v) && Number.isFinite(v.x) && Number.isFinite(v.y),
  welcomed: (v) => typeof v === "boolean",
  example: (v) => validId(v) || v === "cleared",
  draft: (v) => v === null || (record(v) && validId(v.id) && string(v.text, 100000)),
};
function validateSettings(value) {
  check(record(value), "Expected settings.");
  for (const [key, field] of Object.entries(value)) {
    check(Object.hasOwn(settingsRules, key) && settingsRules[key](field), "Invalid diary setting.");
  }
}

function validateWin(win) {
  check(record(win) && validDate(win.createdAt), "Invalid win date.");
  check(string(win.text, 100000), "Use at most 100000 characters.");
  check(
    win.kind === "screenshot" || (win.kind === "note" && win.text.trim()),
    "Expected a note or screenshot.",
  );
}

async function readJSON(path, validate) {
  const data = await readFile(path, "utf8");
  try {
    const value = JSON.parse(data);
    validate(value);
    return value;
  } catch {
    throw problem(500, `Corrupt file ${basename(path)}. Repair or restore it before continuing.`);
  }
}

async function atomic(path, data) {
  const tmp = path + "." + randomUUID() + ".tmp";
  try {
    await writeFile(tmp, Buffer.isBuffer(data) ? data : JSON.stringify(data, null, 2) + "\n", {
      flag: "wx",
      mode: 0o600,
    });
    await rename(tmp, path);
  } finally {
    await rm(tmp, { force: true });
  }
}

async function exists(path) {
  try {
    await lstat(path);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

function dimensions(bytes) {
  check(
    bytes?.length >= 33 &&
      bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) &&
      bytes.toString("ascii", 12, 16) === "IHDR",
    "Expected a PNG image.",
  );
  const width = bytes.readUInt32BE(16),
    height = bytes.readUInt32BE(20);
  check(width && height && Math.max(width, height) <= 2600, "Picture must fit within 2600 pixels.");
  try {
    PNG.sync.read(bytes);
  } catch {
    throw problem(400, "Unreadable PNG image.");
  }
  return { width, height };
}

export function createStore(root) {
  const wins = join(root, "wins"),
    trash = join(root, "trash"),
    settings = join(root, "settings.json");
  const paths = new Map();

  async function preferences(patch) {
    await mkdir(root, { recursive: true });
    const found = await exists(settings);
    const current = found ? await readJSON(settings, validateSettings) : {};
    if (patch !== undefined) {
      validateSettings(patch);
      Object.assign(current, patch);
    }
    if (!found || patch !== undefined) await atomic(settings, current);
    return current;
  }

  async function readWin(base) {
    return readJSON(base + ".json", (win) => {
      validateWin(win);
      check(
        validId(win.id) &&
          (win.kind === "note"
            ? win.image === null
            : win.image === basename(base) + ".png" &&
              [win.width, win.height].every((n) => Number.isInteger(n) && n > 0 && n <= 2600)),
      );
    });
  }

  async function list() {
    await mkdir(wins, { recursive: true });
    const all = [];
    paths.clear();
    for (const month of await readdir(wins, { withFileTypes: true })) {
      if (!month.isDirectory() || !/^\d{4}-\d{2}$/.test(month.name)) continue;
      const dir = join(wins, month.name);
      for (const file of await readdir(dir, { withFileTypes: true })) {
        if (!file.isFile() || !file.name.endsWith(".json")) continue;
        const base = join(dir, file.name.slice(0, -5));
        const win = await readWin(base);
        if (paths.has(win.id)) throw problem(500, "Duplicate win ID in " + file.name);
        paths.set(win.id, base);
        all.push(win);
      }
    }
    return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async function find(id) {
    if (validId(id) && !paths.has(id)) await list();
    const base = paths.get(id);
    if (!base) throw problem(404, "Win not found.");
    const win = await readWin(base);
    if (win.id !== id) throw problem(409, "Diary changed. Reload before editing.");
    return { base, win };
  }

  async function add({ kind, text = "", createdAt = new Date().toISOString(), example, side }, bytes) {
    const win = { kind, text, createdAt, image: null };
    if (side !== undefined) {
      check(["left", "right"].includes(side), "Invalid page.");
      win.side = side;
    }
    validateWin(win);
    check((kind === "screenshot") === Boolean(bytes), "Screenshots require one picture and notes take none.");
    if (bytes) Object.assign(win, dimensions(bytes));
    if (example === "true" && ((await preferences()).example || (await list()).length)) return null;
    const dir = join(wins, createdAt.slice(0, 7));
    await mkdir(dir, { recursive: true });
    const prefix = createdAt.slice(0, 19).replace("T", "-").replaceAll(":", "");
    let base;
    do {
      const suffix = randomBytes(3).toString("hex");
      win.id = Date.now().toString(36) + "-" + suffix;
      base = join(dir, prefix + "-" + suffix);
    } while (paths.has(win.id) || (await exists(base + ".json")) || (await exists(base + ".png")));
    if (bytes) {
      win.image = basename(base) + ".png";
      await atomic(base + ".png", bytes);
    }
    try {
      await atomic(base + ".json", win);
    } catch (error) {
      if (bytes) await rm(base + ".png");
      throw error;
    }
    paths.set(win.id, base);
    if (example === "true") await preferences({ example: win.id });
    return win;
  }

  async function update(id, patch) {
    check(
      record(patch) &&
        Object.keys(patch).length &&
        Object.keys(patch).every((k) => ["text", "createdAt"].includes(k)),
      "Expected text or date.",
    );
    const { base, win } = await find(id);
    Object.assign(win, patch);
    validateWin(win);
    if (patch.createdAt) check(Date.parse(win.createdAt) <= Date.now(), "Choose a day up to today.");
    // As in the original diary, the file stays at its initial path when redated.
    await atomic(base + ".json", win);
    return win;
  }

  async function remove(id) {
    const { base, win } = await find(id);
    await mkdir(trash, { recursive: true });
    const to = join(trash, basename(base));
    if ((await exists(to + ".json")) || (await exists(to + ".png")))
      throw problem(409, "A file with this ID is already in trash.");
    if (win.image) await rename(base + ".png", to + ".png");
    try {
      await rename(base + ".json", to + ".json");
    } catch (error) {
      if (win.image) await rename(to + ".png", base + ".png");
      throw error;
    }
    paths.delete(id);
  }

  async function image(id) {
    const { base, win } = await find(id);
    if (!win.image) throw problem(404, "This win has no image.");
    return readFile(base + ".png");
  }

  // Serialize file operations so overlapping edits cannot lose a settings patch or split a pair.
  let tail = Promise.resolve();
  const serial =
    (fn) =>
    (...args) => {
      const result = tail.then(() => fn(...args));
      tail = result.then(
        () => {},
        () => {},
      );
      return result;
    };
  return {
    list: serial(list),
    add: serial(add),
    update: serial(update),
    remove: serial(remove),
    image: serial(image),
    settings: serial(preferences),
  };
}
