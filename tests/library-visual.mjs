import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { diary } from "./fixture.js";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  ...(existsSync("/usr/bin/chromium") ? { executablePath: "/usr/bin/chromium" } : {}),
  args: ["--enable-unsafe-swiftshader"],
});
const problems = [];
try {
  for (const [width, height] of [
    [375, 812],
    [768, 1024],
    [1440, 900],
    [1920, 1080],
  ]) {
    const server = await diary();
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
    page.setDefaultTimeout(30000);
    page.on("console", (m) => {
      if (m.type() === "error") problems.push(m.text());
    });
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) problems.push([r.status(), r.url()]);
    });
    async function shot(name) {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(250);
      const clipped = await page.evaluate(() =>
        [...document.querySelectorAll("button,input")]
          .filter((el) => {
            if (!el.checkVisibility()) return false;
            const r = el.getBoundingClientRect();
            return r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1;
          })
          .map((el) => el.getAttribute("aria-label") || el.textContent),
      );
      assert.deepEqual(clipped, [], width + " " + name + " controls outside viewport " + clipped);
      await page.screenshot({ path: "qa-results/library/" + width + "-" + name + ".png" });
    }
    try {
      await page.goto(server.url + "/?metrics");
      await page.waitForSelector(".controls");
      await shot("library");
      const live = page.locator(".room canvas");
      await page.click(".mast .primary");
      await page.fill(".editorFields input", "Travels");
      await shot("new");
      await page.click("form .primary");
      await page.waitForSelector("dialog", { state: "detached" });
      await page.waitForSelector(".toast", { state: "detached" });
      await shot("shelf");
      await page.click(".myBooks");
      await shot("books");
      await page.keyboard.press("Escape");
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("+");
      await page.waitForFunction(() => document.querySelector("output").textContent === "120%");
      await shot("zoom");
      if (width === 1440) {
        await page.keyboard.press("l");
        await shot("dark");
        await page.keyboard.press("l");
        await page.keyboard.press("0");
        await page.click('[aria-label="Help"]');
        await shot("help");
        await page.keyboard.press("Escape");
      }
      console.log(
        width,
        await live.getAttribute("data-stats"),
        await page.evaluate(() => ({
          loadMs: Math.round(performance.getEntriesByType("navigation")[0].loadEventEnd),
          transfer: performance.getEntriesByType("resource").reduce((n, r) => n + r.transferSize, 0),
        })),
      );
    } finally {
      await page.close();
      await server.close();
    }
  }
} finally {
  await browser.close();
}
assert.deepEqual(problems, []);
