import { defineConfig, devices } from "@playwright/test";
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
  },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        viewport: { width: 390, height: 844 },
        ...(existsSync(localChromium)
          ? { launchOptions: { executablePath: localChromium } }
          : {}),
      },
    },
    {
      name: "webkit-smoke",
      // Reading sheet at Safari-chrome height plus the dual-pack download /
      // bead-seek regression. Linux WebKit is a signal, not an iOS substitute.
      grep: /390x664|concurrent downloads stay monotonic and bead seeks move audio/,
      use: {
        ...devices["iPhone 13"],
        browserName: "webkit",
        // The Reading test sets 390x664 itself. Keep the bead-seek test at
        // full height and allow mouse-wheel scrolling in Linux WebKit.
        viewport: { width: 390, height: 844 },
        isMobile: false,
        hasTouch: false,
      },
    },
  ],
  webServer: {
    command: "npx next start -p 3487 -H 127.0.0.1",
    url: "http://127.0.0.1:3487",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
