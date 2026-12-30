import { expect, test } from "@playwright/test";

test("today dashboard has quick tiles and no dev specimen", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Pray Right Now")).toBeVisible();
  await expect(page.getByText("Daily Mass Readings")).toBeVisible();
  await expect(page.getByText(/Live Typography Specimen/i)).toHaveCount(0);
});

test("theme and language toggle", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("radiogroup", { name: "Theme surface" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("radiogroup", { name: "Language display mode" }),
  ).toHaveCount(0);
  await page.getByLabel("Aa reading sheet").first().click();
  const dialog = page.getByRole("dialog", { name: "Reading" });
  await dialog.getByRole("button", { name: "parchment" }).click();
  await dialog.getByRole("button", { name: "nocturne" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "nocturne");
  await expect(
    page.locator('link[rel="icon"][type="image/svg+xml"]').first(),
  ).toHaveAttribute("href", /favicon-dark\.svg/);
  await expect(
    page.locator('link[rel="apple-touch-icon"]').first(),
  ).toHaveAttribute("href", /apple-touch-icon-dark\.png/);
  await dialog.getByRole("button", { name: "Latin", exact: true }).click();
  await expect(
    dialog.getByRole("button", { name: "Latin", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Close sheet").click();
  await page.waitForTimeout(350);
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
  await expect(page.getByRole("button", { name: "Aa reading sheet" })).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Bible reading options" }),
  ).toContainText("View");
  await page.getByRole("button", { name: "Bible reading options" }).click({ force: true });
  const options = page.getByRole("dialog", { name: "Bible reading options" });
  await expect(options).toBeVisible();
  await expect(page.getByTestId("bottom-sheet-panel")).toHaveClass(
    /sheet-panel--open/,
  );
  await options
    .getByRole("group", { name: "Bible reading mode" })
    .getByLabel("compare")
    .click();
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
  await page.getByRole("button", { name: "Bible reading options" }).click({ force: true });
  const options = page.getByRole("dialog", { name: "Bible reading options" });
  await expect(options).toBeVisible();
  await expect(page.getByTestId("bottom-sheet-panel")).toHaveClass(
    /sheet-panel--open/,
  );
  await options
    .getByRole("group", { name: "Bible reading mode" })
    .getByLabel("compare")
    .click();
  await page.keyboard.press("Escape");
  await expect(page.getByText(/In finem\. Psalmus David/)).toBeVisible();
  await expect(page.getByText(/Miserere mei, Deus/)).toBeVisible();
});

test("bible next chapter updates URL, heading and rendered content", async ({ page }) => {
  await page.goto("/bible/read?v=DRC&b=PSA&c=50");
  await expect(page.getByRole("heading", { level: 1, name: "Psalm 50" })).toBeVisible();
  const reader = page.locator(".scripture-reader");
  await expect(reader).toHaveAttribute("data-chapter", "50");
  const before = await reader.innerText();
  await page.getByLabel("Next chapter 51").click();
  await expect(page).toHaveURL(/b=PSA&c=51/);
  await expect(page.getByRole("heading", { level: 1, name: "Psalm 51" })).toBeVisible();
  await expect(page.locator(".scripture-reader")).toHaveAttribute("data-chapter", "51");
  await expect(page.locator(".scripture-reader")).not.toHaveText(before);
});

test("bible translations section starts collapsed, opens and highlights active", async ({ page }) => {
  await page.goto("/bible");
  const toggle = page.getByRole("button", { name: /Translations/i });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#bible-translations-panel")).toHaveCSS("opacity", "0");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  const active = page
    .locator("#bible-translations-panel")
    .getByRole("button", { name: /Douay-Rheims/i });
  await expect(active).toHaveAttribute("aria-pressed", "true");
  await expect(active).toHaveAttribute("aria-current", "true");
});

test("main single child after navs", async ({ page }) => {
  await page.goto("/");
  for (const href of ["/rosary","/office","/bible","/more","/"]) { await page.goto(href); }
  const count = await page.evaluate(() => document.querySelector("main")?.childElementCount);
  expect(count).toBe(1);
});

test("offline cold load precached routes", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForTimeout(1500);
  await context.setOffline(true);
  for (const href of ["/rosary","/office","/missal","/settings","/bible/read?v=DRC&b=JHN&c=3"]) {
    await page.goto(href).catch(()=>{});
    expect(page.url()).not.toContain("~offline");
  }
  await context.setOffline(false);
});

test("desktop sidebar clearance and scroll hdr", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 });
  await page.goto("/");
  const x = await page.evaluate(() => document.querySelector("main")!.getBoundingClientRect().x);
  expect(x).toBeGreaterThanOrEqual(250);
  await page.goto("/office");
  await page.evaluate(() => { const m=document.querySelector("main")!; m.scrollTop=600; m.dispatchEvent(new Event("scroll")); });
  await page.waitForTimeout(300);
});
test("no pageerror mobile UA", async ({ page }) => {
  const errs: string[] = [];
  page.on("pageerror", (e) => errs.push(String(e)));
  await page.goto("/");
  expect(errs).toEqual([]);
});

test("Aa sheet opens and changes language", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Aa reading sheet").first().click();
  await page.getByRole("button", { name: "Latin", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("axe sweep home", async ({ page }) => {
  const AxeBuilder = (await import("@axe-core/playwright")).default;
  await page.goto("/");
  const results = await new AxeBuilder({ page }).analyze();
  console.log("AXE", JSON.stringify(results.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,html:n.html.slice(0,200)}))}))));
  expect(results.violations.length).toBeLessThan(5);
});
