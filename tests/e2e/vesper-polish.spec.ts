import { expect, test, type Page } from "@playwright/test";

async function dispatchPointerSwipe(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  await page.evaluate(
    ({ from, to }) => {
      const target = document.querySelector<HTMLElement>(
        '[data-testid="rosary-workspace"]',
      );
      if (!target) throw new Error("Rosary workspace not mounted");
      const base = {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: "touch",
        isPrimary: true,
        button: 0,
      };
      target.dispatchEvent(
        new PointerEvent("pointerdown", {
          ...base,
          buttons: 1,
          clientX: from.x,
          clientY: from.y,
        }),
      );
      target.dispatchEvent(
        new PointerEvent("pointerup", {
          ...base,
          buttons: 0,
          clientX: to.x,
          clientY: to.y,
        }),
      );
    },
    { from, to },
  );
}

test("rosary normal mode swipes between steps and leaves vertical scroll free", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto("/rosary");
  await expect(page.getByText(/Step 1 \//)).toBeVisible();

  // Swipe left advances (next).
  await dispatchPointerSwipe(page, { x: 300, y: 320 }, { x: 140, y: 326 });
  await expect(page.getByText(/Step 2 \//)).toBeVisible();

  // Swipe right rewinds (previous).
  await dispatchPointerSwipe(page, { x: 140, y: 320 }, { x: 300, y: 324 });
  await expect(page.getByText(/Step 1 \//)).toBeVisible();

  // A mostly-vertical gesture must not navigate.
  await dispatchPointerSwipe(page, { x: 220, y: 420 }, { x: 228, y: 220 });
  await expect(page.getByText(/Step 1 \//)).toBeVisible();

  const scrollState = await page.evaluate(() => {
    const main = document.querySelector("main");
    if (!main) return { overflow: 0, scrollTop: 0 };
    const overflow = main.scrollHeight - main.clientHeight;
    main.scrollTop = Math.min(220, overflow);
    return { overflow, scrollTop: main.scrollTop };
  });
  expect(scrollState.overflow).toBeGreaterThan(0);
  expect(scrollState.scrollTop).toBeGreaterThan(0);
});

test("bible verse actions sheet has one close affordance", async ({ page }) => {
  await page.goto("/bible/DRC/PSA/50");
  await page.locator(".scripture-verse").first().click();
  const dialog = page.getByRole("dialog", { name: "Verse actions" });
  await expect(dialog).toBeVisible();
  await expect(
    page.getByTestId("bottom-sheet-header").getByRole("button", {
      name: "Close sheet",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Close verse actions" }),
  ).toHaveCount(0);
});

test("pocket mode swipe rewind works without a fleeting previous-bead pill", async ({
  page,
}) => {
  await page.goto("/rosary");
  await expect(page.getByText(/Step 1 \//)).toBeVisible();
  await page.keyboard.press("p");
  const pocket = page.getByRole("dialog", {
    name: "Pocket Eyes-Free Prayer Mode",
  });
  await expect(pocket).toBeVisible();
  const advance = pocket.getByRole("button", {
    name: /Tap anywhere to advance/,
  });
  await advance.click();
  await expect(pocket.getByText(/Step 2 \//)).toBeVisible();

  await advance.evaluate((element) => {
    const start = new Event("touchstart", { bubbles: true, cancelable: true });
    Object.defineProperty(start, "touches", {
      value: [{ clientX: 120 }],
    });
    element.dispatchEvent(start);
    const end = new Event("touchend", { bubbles: true, cancelable: true });
    Object.defineProperty(end, "changedTouches", {
      value: [{ clientX: 260 }],
    });
    element.dispatchEvent(end);
  });
  await expect(pocket.getByText(/Step 1 \//)).toBeVisible();
  await expect(pocket.getByText("‹ Previous bead")).toHaveCount(0);
});
