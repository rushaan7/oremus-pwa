import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const localChromium = path.join(
  os.homedir(),
  ".cache/ms-playwright/chromium_headless_shell-1260/chrome-linux/headless_shell",
);

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  use: {
    baseURL: "http://127.0.0.1:3487",
    viewport: { width: 390, height: 844 },
    ...(existsSync(localChromium)
      ? { launchOptions: { executablePath: localChromium } }
      : {}),
  },
  webServer: {
    command: "npx next start -p 3487 -H 127.0.0.1",
    url: "http://127.0.0.1:3487",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
