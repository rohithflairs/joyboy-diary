import { test, expect } from "@playwright/test";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import express from "express";

test("Pages works at the repo path without a backend and isolates browser profiles", async ({
  page,
  browser,
}) => {
  const site = express();
  site.use("/joyboy-diary", express.static("client/pages-dist"));
  const server = site.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port + "/joyboy-diary/";
  const failures = [];
  page.on("response", (response) => {
    if (!response.ok() && response.status() !== 304) failures.push(response.url());
  });
  try {
    await page.goto(url);
    await expect(page.locator("#hWhere")).toContainText("this browser");
    await page.fill("#hName", "Bright days");
    await page.click("#hMain");
    await expect(page.locator("body")).toHaveClass(/is-open/);
    await page.click("#slotL .plus");
    await page.fill("#wField", "My first win");
    await page.press("#wField", "Enter");
    await expect(page.locator("#slotL .written")).toHaveText("My first win");
    await expect(page.locator("#flat")).not.toHaveAttribute("aria-busy", "true");
    await page.reload();
    await expect(page.locator("#stamp")).toHaveText("Bright days");
    await page.click("#book");
    await expect(page.locator("body")).toHaveClass(/is-open/);
    await expect(page.locator("#slotL .written")).toHaveText("My first win");
    await expect
      .poll(() => page.locator("#slotL .print img").evaluate((img) => img.naturalWidth))
      .toBeGreaterThan(0);
    await page.click("#slotR .aa");
    const download = page.waitForEvent("download");
    await page.getByText("back up", { exact: true }).click();
    const file = JSON.parse(await readFile(await (await download).path(), "utf8"));
    expect(file.wins).toHaveLength(2);
    expect(file.wins[0].image).toMatch(/^data:image\/png;base64,/);
    expect(file.wins[1].text).toBe("My first win");
    expect(failures).toEqual([]);
    expect(await page.pageErrors()).toEqual([]);
    const other = await browser.newPage();
    await other.goto(url);
    await expect(other.locator("#hello")).toBeVisible();
    await expect(other.locator("#stamp")).toHaveText("little wins");
    await expect(other.locator(".written")).toHaveCount(0);
    await other.close();
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
