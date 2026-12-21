import { expect, test } from "@playwright/test";

test("today dashboard has quick tiles and no dev specimen", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Pray Right Now")).toBeVisible();
  await expect(page.getByText("Daily Mass Readings")).toBeVisible();
  await expect(page.getByText(/Live Typography Specimen/i)).toHaveCount(0);
});

test("theme and language toggle", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: /Parchment/i }).click();
  await page.getByRole("radio", { name: /Nocturne/i }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "nocturne");
  await page.getByRole("radio", { name: "Latine" }).click();
});

test("rosary decade advance and resume after reload", async ({ page }) => {
  await page.goto("/rosary");
  await expect(page.getByText(/Step 1 \//)).toBeVisible();
  await page.locator("body").click({ position: { x: 10, y: 10 } });
  for (let i = 0; i < 15; i++) {
    if (await page.getByText(/Step 10 \//).isVisible().catch(() => false)) break;
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(450);
  }
  await expect(page.getByText(/Step 10 \//)).toBeVisible();
  await page.reload();
  await page.waitForTimeout(1500);
  await expect(page.getByText(/Step 10 \//)).toBeVisible();
});

test("bible parallel reader and version switch", async ({ page }) => {
  await page.goto("/bible/DRC/PSA/50");
  await expect(page.getByText("Psalm 50")).toBeVisible();
  await expect(page.getByText(/Vulgate Ps 50 = Hebrew Ps 51/)).toBeVisible();
  await page.getByRole("button", { name: "compare" }).click();
  await page.getByLabel("Parallel version").selectOption("WEBC");
  await expect(page.getByLabel("Parallel version")).toHaveValue("WEBC");
});

test("manifest is installable and offline reload works", async ({ page, context }) => {
  const manifest = await page.request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBeTruthy();
  const body = await manifest.json();
  expect(body.name).toContain("Oremus");
  expect(body.display).toBe("standalone");
  expect(body.icons.length).toBeGreaterThan(0);

  await page.goto("/");
  await page.waitForFunction(async () => {
    const reg = await navigator.serviceWorker.ready;
    return !!reg.active;
  });
  await page.reload().catch(() => {});
  await page.waitForLoadState("load").catch(() => {});
  await page.waitForTimeout(1000);
  await context.setOffline(true);
  await page.reload();
  await page.waitForTimeout(1500);
  await expect(page.getByText("Pray Right Now")).toBeVisible();
  await context.setOffline(false);
});

test("psalm 50 single default then compare alignment", async ({ page }) => {
  await page.goto("/bible/DRC/PSA/50");
  await expect(page.getByText(/Unto the end, a psalm of David/)).toBeVisible();
  // Single mode default: no Latin parallel line yet
  await expect(page.getByText(/In finem\. Psalmus David/)).toHaveCount(0);
  await page.getByRole("button", { name: "compare" }).click();
  await expect(page.getByText(/In finem\. Psalmus David/)).toBeVisible();
  await expect(page.getByText(/Miserere mei, Deus/)).toBeVisible();
});

test("privacy lock stores only a salted hash", async ({ page }) => {
  await page.goto("/settings");
  await page.getByLabel("Privacy PIN").fill("2468");
  await page.getByRole("button", { name: /Set PIN/ }).click();
  await expect(page.getByText(/Privacy lock set/)).toBeVisible();
  const stored = await page.evaluate(() =>
    localStorage.getItem("oremus_privacy_pin_hash"),
  );
  expect(stored).toBeTruthy();
  expect(stored).not.toContain("2468");
  expect(stored!.split(":")[1]).toHaveLength(64);
  await page.getByLabel("Privacy PIN").fill("0000");
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(page.getByText(/Incorrect PIN/)).toBeVisible();
  await page.getByLabel("Privacy PIN").fill("2468");
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(page.getByText(/Privacy lock unlocked/)).toBeVisible();
});
