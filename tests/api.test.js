import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { diary } from "./fixture.js";

let root, api, close;
beforeEach(async () => {
  ({ root, api, close } = await diary());
});
afterEach(async () => close());

const json = (method, data) => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});
const png = await readFile("client/public/art/example.png");
const shot = (bytes = png, example = false) => {
  const body = new FormData();
  body.set("kind", "screenshot");
  body.set("createdAt", "2020-11-12T20:00:00.000Z");
  body.set("image", new Blob([bytes], { type: "image/png" }), "../../test.png");
  if (example) body.set("example", "true");
  return api("wins", { method: "POST", body });
};

test("notes and screenshots sort, edit, and move to trash with identical PNG data", async () => {
  const note = await api("wins", json("POST", { kind: "note", text: "yes" }));
  assert.equal(note.status, 201);
  const picture = await (await shot()).json();
  assert.ok(picture.width && picture.height);
  assert.match(picture.image, /^2020-11-12-200000-[a-f0-9]{6}\.png$/);
  const path = "wins/" + picture.id;
  assert.deepEqual(Buffer.from(await (await api(path + "/image")).arrayBuffer()), png);
  const wins = await (await api("wins")).json();
  assert.deepEqual(wins, [picture, await note.json()]);
  const patch = { createdAt: "2021-03-11T10:20:30.000Z", text: "done" };
  assert.deepEqual(await (await api(path, json("PATCH", patch))).json(), { ...picture, ...patch });
  assert.equal((await api(path, { method: "DELETE" })).status, 204);
  assert.equal((await api(path + "/image")).status, 404);
  assert.deepEqual(await readFile(join(root, "trash", picture.image)), png);
  assert.equal((await readdir(join(root, "trash"))).length, 2);
});

test("only one example even across concurrent first visits and deletion", async () => {
  const attempts = await Promise.all([shot(png, true), shot(png, true)]);
  assert.deepEqual(attempts.map((r) => r.status).sort(), [200, 201]);
  const { example } = await (await api("settings")).json();
  assert.equal((await api("wins/" + example, { method: "DELETE" })).status, 204);
  assert.equal(await (await shot(png, true)).json(), null);
});

test("concurrent settings merge and corrupt settings are preserved", async () => {
  await Promise.all(
    [{ name: "Diary" }, { rule: "grid" }].map((patch) => api("settings", json("PUT", patch))),
  );
  assert.deepEqual(await (await api("settings")).json(), { name: "Diary", rule: "grid" });
  const path = join(root, "settings.json");
  await writeFile(path, "{");
  const res = await api("settings", json("PUT", { cover: "red" }));
  assert.equal(res.status, 500);
  assert.match((await res.json()).error, /settings.json/);
  assert.equal(await readFile(path, "utf8"), "{");
});

test("a corrupt win blocks reads and edits without erasing data", async () => {
  const w = await (await shot()).json();
  const file = join(root, "wins", "2020-11", w.image.replace(".png", ".json"));
  await writeFile(file, "broken");
  assert.equal((await api("wins")).status, 500);
  const res = await api("wins/" + w.id, json("PATCH", { text: "changed" }));
  assert.equal(res.status, 500);
  assert.match((await res.json()).error, /Corrupt file/);
  assert.equal(await readFile(file, "utf8"), "broken");
});

test("reject invalid types, dates, uploads, untrusted paths and cross-origin writes", async () => {
  assert.equal((await shot("fake png")).status, 400);
  for (const data of [
    { kind: "unknown" },
    { kind: "note", text: " " },
    { kind: "note", text: "ok", createdAt: "../" },
  ]) {
    assert.equal((await api("wins", json("POST", data))).status, 400);
  }
  assert.equal((await api("wins/..%2Fsettings", { method: "DELETE" })).status, 404);
  const w = await (await shot()).json();
  for (const data of [{ image: "../settings.json" }, { createdAt: "9999-02-01T00:00:00.000Z" }]) {
    assert.equal((await api("wins/" + w.id, json("PATCH", data))).status, 400);
  }
  assert.equal(
    (await api("wins/" + w.id, { method: "DELETE", headers: { Origin: "https://example.com" } })).status,
    403,
  );
});

test("a volume has its own entries, images and settings without moving legacy files", async () => {
  const id = "5bb943dc-52bc-499f-a0a1-ad577ecafa06";
  const path = "books/" + id + "/";
  await api("settings", json("PUT", { name: "First" }));
  const picture = await (await api("wins", { method: "POST", body: shot() })).json();
  const legacy = await (await api("wins")).json();
  await api(path + "settings", json("PUT", { name: "Second", bookmark: "sage", lettering: "modern" }));
  await api(path + "wins", json("POST", { kind: "note", text: "Only in second", side: "right" }));
  assert.equal((await (await api(path + "wins")).json())[0].text, "Only in second");
  assert.equal((await api(path + "wins/" + picture.id + "/image")).status, 404);
  assert.equal((await api(path + "wins/" + picture.id, { method: "DELETE" })).status, 404);
  assert.deepEqual(await (await api("wins")).json(), legacy);
  assert.equal((await (await api("settings")).json()).name, "First");
  assert.equal((await api("settings", json("PUT", { shelf: ["original", id] }))).status, 200);
  for (const shelf of [[".."], ["original", "original"], [null]])
    assert.equal((await api("settings", json("PUT", { shelf }))).status, 400);
  assert.equal((await api("books/..%2Fprivate/wins")).status, 400);
  assert.equal((await api("books/original/wins")).status, 400);
});
