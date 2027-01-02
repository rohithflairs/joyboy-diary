import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PNG } from "pngjs";
import { diary } from "./fixture.js";

let server;
test.beforeEach(async ({ page }) => {
  server = await diary();

  await page.goto(server.url+"/?desk");
  await expect(page.locator("#hCovers button")).toHaveCount(5);
});
test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
  await page.close();
  await server.close();
});

const open = async (page) => {
  await page.click("#hMain");
  await expect(page.locator("body")).toHaveClass(/is-open/);
};
const wins = async () => (await server.api("wins")).json();
const settings = async () => (await server.api("settings")).json();
const fail = (route) => route.fulfill({ status: 500, json: { error: "Disk full" } });

test("cover, turns, ribbon, closed-book hit test and preferences survive reload", async ({ page }) => {
  await page.fill("#hName", "Good days");
  await page.click('#hCovers [title="navy"]');
  await expect(page.locator("#stamp")).toHaveClass(/navy/);
  await expect(page.locator("#stamp")).toHaveText("Good days");
  await open(page);
  await expect(page.locator("#slotL .note")).toHaveText("this made my week");
  await page.click("#slotR .aa");
  await page.click('#look [data-rule="grid"]');
  await page.click("#slotL .month");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#turn")).toHaveClass("on");
  await expect(page.locator("#flat")).not.toHaveClass(/marked/);
  await page.click("#tailHit");
  await expect(page.locator("#flat")).toHaveClass(/marked/);
  await page.keyboard.press("Escape");
  await expect(page.locator("body")).toHaveClass(/is-shut/);
  await page.reload();
  await expect(page.locator("#book")).toBeVisible();
  await expect(page.locator("#hello")).toBeHidden();
  await expect(page.locator("#flat")).toHaveAttribute("data-rule", "grid");
  await page.click("#book", { position: { x: 2, y: 2 } });
  await expect(page.locator("#book")).not.toHaveClass(/busy/);
  await page.hover("#book");
  await expect(page.locator("#book")).toHaveClass(/hover/);
  await page.click("#book");
  await expect(page.locator("body")).toHaveClass(/is-open/);
  expect(await wins()).toHaveLength(1);
});

test("failed writes retain text, draft survives reload, edit and tear out", async ({ page }) => {
  await open(page);
  await page.click("#slotL .plus");
  await page.fill("#wField", "Built my app");
  await page.route("**/api/wins", fail, { times: 1 });
  await page.press("#wField", "Enter");
  await expect(page.locator("#notice")).toContainText("Disk full");
  await expect(page.locator("#wField")).toHaveValue("Built my app");
  await page.click("#notice button");
  await page.click("#wSave");
  await expect(page.locator("#slotL .written")).toHaveText("Built my app");
  await expect(page.locator("#flat")).not.toHaveAttribute("aria-busy", "true");
  await page.click("#slotL .written");
  await expect(page.locator("#zoom")).toBeVisible();
  await page.fill("#zField", "First working build");
  await expect.poll(async () => (await settings()).draft?.text).toBe("First working build");
  await page.reload();
  await expect(page.locator("#zField")).toBeVisible();
  await expect(page.locator("#zField")).toHaveValue("First working build");
  await page.route("**/api/wins/*", fail, { times: 1 });
  await page.press("#zField", "Enter");
  await expect(page.locator("#notice")).toContainText("Disk full");
  await expect(page.locator("#zField")).toHaveValue("First working build");
  await page.click("#notice button");
  await page.fill("#zDate", "2020-06-07");
  await page.press("#zField", "Enter");
  await expect(page.locator("#zoom")).toBeHidden();
  const [first] = await wins();
  expect(first.text).toBe("First working build");
  expect(first.createdAt).toMatch(/^2020-06-07/);
  await expect(page.locator("#jumpDate")).toHaveValue("2020-06-07");
  await page.click("#slotL .written");
  await page.click("#zDel");
  await page.click("#zYes");
  await expect(page.locator("#zoom")).toBeHidden();
  expect(await wins()).toHaveLength(1);
});

test("backups distinguish different pictures with identical date and caption", async ({ page }) => {
  await open(page);
  await page.click("#slotR .aa");
  const downloading = page.waitForEvent("download");
  await page.getByText("back up", { exact: true }).click();
  const backup = JSON.parse(await readFile(await (await downloading).path(), "utf8"));
  expect(backup.version).toBe(1);
  expect(backup.wins[0].image).toMatch(/^data:image\/png;base64,/);
  const image =
    "data:image/png;base64," + PNG.sync.write(new PNG({ width: 10, height: 10 })).toString("base64");
  const extra = { ...backup.wins[0], image };
  backup.wins.push(extra, extra);
  const file = {
    name: "restore.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  };
  async function restore() {
    const pick = page.waitForEvent("filechooser");
    await page.getByText("restore", { exact: true }).click();
    await (await pick).setFiles(file);
  }
  await restore();
  await expect(page.locator(".lstatus")).toHaveText("Restored 1 entry");
  expect(await wins()).toHaveLength(2);
  await page.getByText("clear all…").click();
  await page.getByText("yes, clear it").click();
  await expect(page.locator(".lstatus")).toHaveText("the diary is empty");
  await page.reload();
  await expect(page.locator("#book")).toBeVisible();
  await page.press("#book", "Enter");
  await expect(page.locator("body")).toHaveClass(/is-open/);
  expect(await wins()).toHaveLength(0);
});

test("phone swipe changes page, then turns a spread", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(page.locator("#slotL .print")).toBeInViewport();
  await expect(page.locator("#slotR .aa")).not.toBeInViewport();
  await page.mouse.move(310, 460);
  await page.mouse.down();
  await page.mouse.move(100, 460, { steps: 10 });
  await page.mouse.up();
  await expect(page.locator("#slotR .aa")).toBeInViewport();
  await page.mouse.click(350, 460);
  await expect(page.locator("#flat")).not.toHaveClass(/marked/);
});

test("picture picker uses filename dates, scales pictures and supports caption edits", async ({ page }) => {
  await open(page);
  await page.click("#slotR .aa");
  const chooser = page.waitForEvent("filechooser");
  await page.getByText("add pictures…").click();
  const png = PNG.sync.write(new PNG({ width: 3000, height: 600 }));
  await (await chooser).setFiles([{ name: "my win 2021-01-05.png", mimeType: "image/png", buffer: png }]);
  await expect(page.locator("#slotL .page")).toHaveAttribute("data-date", "2021-01-05");
  await expect(page.locator("#slotL .print")).toHaveCount(1);
  expect(await wins()).toHaveLength(2);
  await expect(page.locator("#flat")).not.toHaveAttribute("aria-busy", "true");
  const [first] = await wins();
  expect(first.createdAt).toContain("2021-01-05");
  expect([first.width, first.height]).toEqual([2600, 520]);
  await page.locator("#slotL .print").first().click();
  await page.fill("#zField", "Remember this day");
  await page.mouse.click(30, 30);
  await expect(page.locator("#slotL .note").first()).toHaveText("Remember this day");
  await expect(page.locator("#zoom")).toBeHidden();
});

test("paste opens the shut book, keyboard editing cancels and desk click closes", async ({ page }) => {
  await page.evaluate(() => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", "A nice surprise");
    document.body.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true }));
  });
  await expect(page.locator("#slotL .written")).toHaveText("A nice surprise");
  await expect(page.locator("#flat")).not.toHaveAttribute("aria-busy", "true");
  await page.press("#slotL .written", "Enter");
  await page.fill("#zField", "Changed my mind");
  await page.press("#zField", "Escape");
  await expect(page.locator("#zoom")).toBeHidden();
  expect((await wins())[1].text).toBe("A nice surprise");
  await page.mouse.click(30, 200);
  await expect(page.locator("body")).toHaveClass(/is-shut/);
});

test("a date owns both pages, keeps photos on the chosen day and expands only the overflowing page", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const date = page.locator("#jumpDate");
  await date.fill("2024-02-29");
  await expect(page.locator("#slotR .page")).toHaveAttribute("data-date", "2024-02-29");
  await page.click("#slotL .emptyPrompt");
  await page.fill("#wField", "A leap day");
  await page.click("#wSave");
  await expect(page.locator("#slotL .written")).toHaveText("A leap day");
  const idle = () => expect(page.locator("#flat")).not.toHaveAttribute("aria-busy", "true");
  await idle();
  const upload = page.waitForEvent("filechooser");
  await page.click("#slotR .photo");
  await (
    await upload
  ).setFiles({
    name: "2020-01-01.png",
    mimeType: "image/png",
    buffer: await readFile("client/public/art/example.png"),
  });
  await expect(page.locator("#slotR .print img")).toBeVisible();
  await idle();
  await expect(page.locator("#slotR .expand")).toBeHidden();
  const words = "My long entry.\n\n".repeat(180) + "The last sentence.";
  await page.click("#slotR .plus");
  await page.fill("#wField", words);
  await page.click("#wSave");
  await expect(page.locator("#slotR .expand")).toBeVisible();
  await idle();
  await expect(page.locator("#slotL .expand")).toBeHidden();
  await page.click("#slotR .expand");
  const reader = page.locator("#reader");
  await expect(reader).toBeVisible();
  await expect(reader.locator(".slot")).toHaveCount(2);
  await expect(reader.locator("img")).toBeVisible();
  expect(await reader.locator(".written").textContent()).toEqual(words);
  await reader.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  expect(await reader.evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
  await expect(page.locator("#exitReader")).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(reader).toBeHidden();
  await page.click("#nextDay");
  await expect(date).toHaveValue("2024-03-01");
  await expect(page.locator("#slotL .slot, #slotR .slot")).toHaveCount(0);
  await page.keyboard.press("ArrowLeft");
  await expect(date).toHaveValue("2024-02-29");
  await expect(page.locator("#slotL .written")).toHaveText("A leap day");
  await page.click("#slotR .expand");
  await reader.locator(".entryEdit").last().click();
  await expect(page.locator("#zField")).toHaveValue(words);
  await page.fill("#zField", "Short again");
  await page.click("#zSave");
  await expect(page.locator("#slotR .expand")).toBeHidden();
  await page.reload();
  await page.click("#book");
  await expect(date).toBeVisible();
  await date.fill("2024-02-29");
  await expect(page.locator("#slotR .written")).toHaveText("Short again");
  await expect(page.locator("#slotR .print")).toBeVisible();
  await expect(page.locator("#slotL .written")).toHaveText("A leap day");
});
