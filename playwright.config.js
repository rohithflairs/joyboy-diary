import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";

export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.js",
  timeout: 40000,
  use: {
    launchOptions: existsSync("/usr/bin/chromium") ? { executablePath: "/usr/bin/chromium" } : {},
    viewport: { width: 1200, height: 780 },
  },
});
