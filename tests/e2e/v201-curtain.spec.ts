import { expect, test } from "@playwright/test";

test("launch curtain never blocks clicks after bfcache restore", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(page.getByTestId("launch-curtain")).toHaveCount(0);
  const blocked = await page.evaluate(() => {
    const el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
    return el?.closest("[data-testid=launch-curtain]") !== null && el?.closest("[data-testid=launch-curtain]") !== undefined;
  });
  expect(blocked).toBe(false);
  await page.getByRole("link", { name: /Settings/i }).first().click();
  await expect(page).toHaveURL(/settings/);
});
