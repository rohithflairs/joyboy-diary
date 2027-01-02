import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import express from "express";
import { once } from "node:events";
import { diary } from "./fixture.js";

const button = (page, name) => page.getByRole("button", { name, exact: true });
async function start(page, url) {
  await page.goto(url);
  await expect(page.locator(".controls")).toBeVisible({ timeout: 25000 });
}
async function create(page, name) {
  await button(page, "New book").first().click();
  await page.getByLabel("Book name").fill(name);
  await button(page, "navy cover").click();
  await button(page, "script lettering").click();
  await button(page, "sage bookmark").click();
  await button(page, "Create book").click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
}
async function back(page, d) {
  await d.locator("#closeDiary").click();
  await expect(page.locator("iframe")).toHaveCount(0, { timeout: 14000 });
}
test("3D picking, light, camera, shelf drag, editing and independent diaries", async ({ page }) => {
  test.setTimeout(140000);
  const s = await diary();
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  try {
    await page.setViewportSize({ width: 960, height: 720 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const post = (method, data) => ({
      method,
      body: JSON.stringify(data),
      headers: { "Content-Type": "application/json" },
    });
    await s.api("settings", post("PUT", { name: "Original", rule: "grid" }));
    await s.api("wins", post("POST", { kind: "note", text: "My existing note" }));
    await start(page, s.url);
    const canvas = page.locator(".room canvas");
    await expect(canvas).toBeVisible();
    await button(page, "Zoom in").click();
    await expect(page.locator("output")).toHaveText("120%");
    await page.keyboard.press("0");
    await expect(page.locator("output")).toHaveText("100%");
    await page.mouse.click(480, 115);
    await expect(button(page, "Turn light on")).toBeVisible();
    await button(page, "Turn light on").click();
    await page.mouse.click(480, 307);
    const d = page.frameLocator("iframe");
    await expect(d.locator("#slotL .written")).toHaveText("My existing note", { timeout: 14000 });
    await expect(d.locator("#flat")).toHaveAttribute("data-rule", "grid");
    await back(page, d);
    await create(page, "Travel");
    await page.mouse.click(535, 307);
    await expect(d.locator("body.is-open")).toBeVisible({ timeout: 14000 });
    await expect(d.locator("#slotL .slot")).toHaveCount(0);
    await expect(d.locator("#stamp")).toHaveText("Travel");
    await expect(d.locator("#stamp")).toHaveClass(/navy/);
    await d.locator("#slotR .plus").click();
    await d.locator("#wField").fill("First trip");
    await d.locator("#wSave").click();
    await expect(d.locator("#flat:not([aria-busy]) #slotR .written")).toHaveText("First trip");
    await back(page, d);
    await page.mouse.move(535, 304);
    await page.mouse.down();
    await page.mouse.move(425, 304, { steps: 4 });
    await page.mouse.up();
    await expect(page.getByText("Shelf order saved")).toBeVisible();
    await button(page, "My books").click();
    await expect(page.locator(".bookLink").first()).toHaveText("Travel");
    const downloading = page.waitForEvent("download");
    await button(page, "Back up Travel").click();
    const file = JSON.parse(await readFile(await (await downloading).path(), "utf8"));
    expect(file.wins.map((e) => e.text)).toEqual(["First trip"]);
    await button(page, "Edit Travel").click();
    await page.getByLabel("Book name").fill("Journeys");
    await button(page, "Save changes").click();
    await expect(page.getByText("Changes saved")).toBeVisible();
    await start(page, s.url);
    await button(page, "My books").click();
    await expect(page.locator(".bookLink").first()).toHaveText("Journeys");
    await button(page, "Edit Journeys").click();
    await button(page, "Delete book").click();
    await button(page, "Cancel").click();
    await button(page, "My books").click();
    await button(page, "Edit Journeys").click();
    await button(page, "Delete book").click();
    await button(page, "Delete book").click();
    await expect(page.locator(".bookLink")).toHaveCount(1);
    expect((await (await s.api("wins")).json()).map((w) => w.text)).toEqual(["My existing note"]);
    expect(await page.pageErrors()).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await page.close();
    await s.close();
  }
});

test("Pages on a phone preserves the existing IndexedDB diary and works without WebGL", async ({ page }) => {
  test.setTimeout(80000);
  const site = express();
  site.use("/joyboy-diary", express.static("client/pages-dist"));
  const server = site.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port + "/joyboy-diary/";
  try {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type.startsWith("webgl") ? null : original.call(this, type, ...args);
      };
    });
    await page.goto(url + "?desk");
    await page.fill("#hName", "Original");
    await page.click("#hMain");
    await expect(page.locator("#slotL .print")).toBeVisible();
    await page.goto(url);
    await expect(page.locator(".flatShelf")).toBeVisible();
    await create(page, "Private");
    await button(page, "Private").click();
    const d = page.frameLocator("iframe");
    await d.locator("#slotL .plus").click();
    await d.locator("#wField").fill("Second volume");
    await d.locator("#attach").setInputFiles("client/public/art/example.png");
    await d.locator("#wSave").click();
    await expect(d.locator("#flat:not([aria-busy]) #slotL .note")).toHaveText("Second volume");
    await back(page, d);
    await page.reload();
    await button(page, "Original").click();
    await expect(d.locator("#slotL .note")).toHaveText("this made my week");
    await back(page, d);
    await button(page, "Private").click();
    await expect(d.locator("#slotL .note")).toHaveText("Second volume");
    await expect(d.locator("#slotL img")).toBeVisible();
    await back(page, d);
    await button(page, "My books").click();
    await button(page, "Move Private earlier").click();
    await expect(page.locator(".bookLink").first()).toHaveText("Private");
    await button(page, "Edit Private").click();
    await button(page, "Delete book").click();
    await button(page, "Delete book").click();
    await expect(page.locator(".bookLink")).toHaveCount(1);
    await page.reload();
    await button(page, "Original").click();
    await expect(d.locator("#slotL .note")).toHaveText("this made my week");
    expect(await page.pageErrors()).toEqual([]);
  } finally {
    await page.close();
    server.closeAllConnections();
    server.close();
  }
});

test("normal motion on Pages and dragging on the second shelf preserve the first shelf", async ({ page }) => {
  test.setTimeout(120000);
  const site = express();
  site.use("/joyboy-diary", express.static("client/pages-dist"));
  const server = site.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port + "/joyboy-diary/";
  try {
    await page.setViewportSize({ width: 960, height: 720 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(url + "?desk");
    await page.waitForSelector("#hName");
    // Populate a private fixture in one pass, without animating eleven creations.
    const names = await page.evaluate(async () => {
      const shelf = ["original", ...Array.from({ length: 11 }, () => crypto.randomUUID())];
      const names = [
        "Joyboy",
        "Travels",
        "Notes",
        "Letters",
        "Recipes",
        "Seasons",
        "Sketches",
        "Garden",
        "Ideas",
        "Memories",
        "Summer",
        "Winter",
      ];
      await Promise.all(
        shelf.map(
          (id, i) =>
            new Promise((resolve, reject) => {
              const open = indexedDB.open(i ? "joyboy-diary-" + id : "joyboy-diary", 1);
              open.onupgradeneeded = () => {
                open.result.createObjectStore("settings");
                open.result.createObjectStore("pictures");
                open.result.createObjectStore("wins", { keyPath: "id" }).createIndex("date", "createdAt");
              };
              open.onerror = () => reject(open.error);
              open.onsuccess = () => {
                const tx = open.result.transaction("settings", "readwrite");
                const cover = ["black", "green", "navy", "red", "tan"][i % 5];
                tx.objectStore("settings").put({ name: names[i], cover, ...(i ? {} : { shelf }) }, "diary");
                tx.oncomplete = () => {
                  open.result.close();
                  resolve();
                };
                tx.onabort = () => reject(tx.error);
              };
            }),
        ),
      );
      return names;
    });
    await start(page, url);
    await expect(page.locator(".bays")).toHaveText("1 / 2");
    if (process.env.JOYBOY_CAPTURE) await page.screenshot({ path: "qa-results/library/960-full.png" });
    await button(page, "Next shelf").click();
    await expect(page.locator(".bays")).toHaveText("2 / 2");
    await page.mouse.move(535, 304);
    await page.mouse.down();
    await page.mouse.move(425, 304, { steps: 4 });
    await page.mouse.up();
    await expect(page.getByText("Shelf order saved")).toBeVisible({ timeout: 10000 });
    await button(page, "My books").click();
    await expect(page.locator(".bookLink")).toHaveText([...names.slice(0, 10), "Winter", "Summer"]);
    await button(page, "Summer").click();
    const d = page.frameLocator("iframe");
    await expect(d.locator("body.is-open")).toBeVisible({ timeout: 20000 });
    await expect(d.locator("#stamp")).toHaveText("Summer");
    await back(page, d);
    await button(page, "Previous shelf").click();
    await expect(page.locator(".bays")).toHaveText("1 / 2");
    expect(await page.pageErrors()).toEqual([]);
  } finally {
    await page.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});
