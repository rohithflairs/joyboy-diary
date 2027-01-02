import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { diary } from "./fixture.js";
import assert from "node:assert/strict";
const browser = await chromium.launch(
  existsSync("/usr/bin/chromium") ? { executablePath: "/usr/bin/chromium" } : {},
);
const issues = [];
for (const [width, height] of [
  [1440, 900],
  [375, 812],
  [768, 1024],
  [1920, 1080],
]) {
  const server = await diary();
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
  page.setDefaultTimeout(12000);
  page.on("console", (m) => {
    if (m.type() === "error") issues.push(m.text());
  });
  page.on("pageerror", (e) => issues.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) issues.push([r.url(), r.status()]);
  });
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(120);
    const clipped = await page.evaluate(() => {
      const controls = document.querySelectorAll(
        "#dayNav button, #dayLabel, #sideNav button, .pslot:not([inert]) .pageActions button, #wActions button, #zBar button, #exitReader",
      );
      return [...controls]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return (
            el.checkVisibility() && r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)
          );
        })
        .map((el) => el.id || el.className);
    });
    assert.deepEqual(clipped, [], width + " " + name + " clipped controls " + clipped);
    await page.screenshot({ path: "qa-results/visual/" + width + "-" + name + ".png" });
  };
  try {
    await page.goto(server.url+"/?desk");
    await page.waitForSelector("#hCovers button");
    await shot("welcome");
    console.log(
      width,
      await page.evaluate(() => ({
        loadMs: Math.round(performance.getEntriesByType("navigation")[0].loadEventEnd),
        resources: performance.getEntriesByType("resource").length,
        bytes: performance.getEntriesByType("resource").reduce((n, r) => n + r.transferSize, 0),
      })),
    );
    await page.click("#hMain");
    await page.waitForSelector("body.is-open");
    await shot("diary");
    if (width < 700) await page.click("#rightPage");
    await page.click("#slotR .aa");
    await shot("settings");
    await page.click("#closeLook");
    await page.click("#slotR .plus");
    const text =
      "Today I walked along the river. The water was so still that it looked like a second sky.\n\n";
    await page.fill("#wField", text.repeat(16) + "Coming home.");
    await shot("write");
    await page.setInputFiles("#attach", "client/public/art/example.png");
    await page.waitForSelector("#wPic");
    await shot("attachment");
    assert.ok(await page.locator("#wPic").evaluate((img) => img.naturalWidth > 0));
    await page.click("#wAttach");
    await page.click("#wSave");
    await page.waitForSelector("#flat:not([aria-busy]) #slotR .expand");
    await shot("overflow");
    await page.click("#slotR .expand");
    await page.waitForSelector("#reader[open]");
    await shot("reader");
    assert.equal(await page.locator("#reader .written").innerText(), text.repeat(16) + "Coming home.");
    await page.click("#exitReader");
    await page.click("#nextDay");
    await page.waitForSelector("#flat:not(.marked) #slotL .emptyPrompt");
    await shot("empty");
    await page.click("#today");
    await page.waitForSelector("#flat.marked");
    await page.locator("#slotL .print").click();
    await page.waitForSelector("#zImg");
    await shot("zoom");
    assert.ok(await page.locator("#zImg").evaluate((img) => img.naturalWidth > 0));
    await page.keyboard.press("Escape");
    await page.waitForSelector("#zoom", { state: "hidden" });
    assert.ok(await page.isVisible("#closeDiary"), "Escape should leave the book open");
    await page.click("#closeDiary");
    await page.waitForSelector("body.is-shut");
    await shot("cover");
  } catch (err) {
    await page.screenshot({ path: "qa-results/visual/" + width + "-error.png" });
    console.error(width, err.message.slice(0, 800));
    issues.push(err.message);
  } finally {
    await page.close();
    await server.close();
  }
}
await browser.close();
assert.deepEqual(issues, []);
