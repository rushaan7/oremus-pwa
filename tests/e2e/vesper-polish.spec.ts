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

test("rosary jump row stays on one line with all seven pills at 390px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/rosary");
  await expect(page.getByText(/Step 1 \//)).toBeVisible();
  const row = page.getByTestId("rosary-jump-row");
  await expect(row).toBeVisible();

  const geometry = await row.evaluate((element) => {
    const controls = Array.from(
      element.querySelectorAll<HTMLElement>("button, input[type=checkbox]"),
    );
    const rects = controls.map((control) => control.getBoundingClientRect());
    const rowRect = element.getBoundingClientRect();
    return {
      count: controls.length,
      labels: controls.map((control) => control.getAttribute("aria-label")),
      pressed: controls.map((control) =>
        control.getAttribute("aria-pressed"),
      ),
      tops: rects.map((rect) => rect.top),
      wraps: rects.some(
        (rect) => Math.abs(rect.top - (rects[0]?.top ?? 0)) > 1,
      ),
      minLeft: Math.min(...rects.map((rect) => rect.left)),
      maxRight: Math.max(...rects.map((rect) => rect.right)),
      rowLeft: rowRect.left,
      rowRight: rowRect.right,
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
    };
  });

  expect(geometry.count).toBe(7);
  expect(geometry.labels).toEqual([
    "Jump to opening prayers",
    "Jump to Decade 1",
    "Jump to Decade 2",
    "Jump to Decade 3",
    "Jump to Decade 4",
    "Jump to Decade 5",
    "Jump to closing prayers",
  ]);
  expect(geometry.pressed[0]).toBe("true");
  expect(geometry.pressed[1]).toBe("false");
  expect(geometry.wraps).toBe(false);
  expect(geometry.minLeft).toBeGreaterThanOrEqual(geometry.rowLeft - 1);
  expect(geometry.maxRight).toBeLessThanOrEqual(geometry.rowRight + 1);
  expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth + 1);
});

test("removed inline language switchers stay inside Aa and Settings", async ({
  page,
}) => {
  for (const path of [
    "/",
    "/rosary",
    "/office",
    "/prayers/nicene-creed",
    "/rites/table-blessings",
  ]) {
    await page.goto(path);
    await expect(
      page.getByRole("radiogroup", { name: /Language/i }),
      path,
    ).toHaveCount(0);
  }
});

test("search overlay has quick jumps, categorized results, clear/close and clean exit", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Search" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Search Oremus" });
  await expect(dialog).toBeVisible();
  for (const label of [
    "Pray the Rosary",
    "Rite of Major Exorcism",
    "Table Blessings",
    "Psalms",
  ]) {
    await expect(dialog.getByRole("option", { name: new RegExp(label) })).toBeVisible();
  }
  const input = dialog.getByRole("combobox", { name: "Search" });
  await input.fill("exorcism");
  await expect(dialog.getByRole("option", { name: /Rite of Major Exorcism/i }).first()).toBeVisible();
  await expect(dialog.getByRole("option").first()).toContainText("Rites");

  await dialog.getByRole("button", { name: "Clear search" }).click();
  await expect(input).toHaveValue("");
  await expect(dialog.getByRole("option", { name: /Table Blessings/i })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  await page.getByRole("button", { name: "Search" }).first().click();
  const reopened = page.getByRole("dialog", { name: "Search Oremus" });
  const reopenedInput = reopened.getByRole("combobox", { name: "Search" });
  await expect(
    reopened.getByRole("option", { name: /Pray the Rosary/i }),
  ).toBeVisible();
  await reopenedInput.press("ArrowDown");
  await reopenedInput.press("ArrowUp");
  await reopenedInput.press("Enter");
  await expect(page).toHaveURL(/\/rosary/);
});

test("dark theme selection and scrollbar rules resolve at 390x664", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "oremus_settings",
      JSON.stringify({
        state: { theme: "nocturne", themePreference: "nocturne" },
        version: 0,
      }),
    );
  });
  await page.goto("/more");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "nocturne");
  await expect(
    page.getByRole("heading", { name: "More & Library" }),
  ).toBeVisible();

  const audit = await page.evaluate(() => {
    const html = document.documentElement;
    const rootStyle = getComputedStyle(html);
    const h1 = document.querySelector("h1");
    let pseudo: { backgroundColor?: string; color?: string; error?: boolean } | null =
      null;
    if (h1) {
      try {
        const selection = getComputedStyle(h1, "::selection");
        pseudo = {
          backgroundColor: selection.backgroundColor,
          color: selection.color,
        };
      } catch {
        pseudo = { error: true };
      }
    }
    const selectionRules: Array<{
      selector: string;
      background: string;
      color: string;
    }> = [];
    const walk = (rules: CSSRuleList | undefined) => {
      if (!rules) return;
      for (const rule of Array.from(rules)) {
        const styleRule = rule as CSSStyleRule & {
          cssRules?: CSSRuleList;
          selectorText?: string;
        };
        if (
          styleRule.selectorText &&
          styleRule.selectorText.includes('data-theme="nocturne"') &&
          styleRule.selectorText.includes("::selection")
        ) {
          selectionRules.push({
            selector: styleRule.selectorText,
            background:
              styleRule.style?.backgroundColor ||
              styleRule.style?.getPropertyValue("background") ||
              "",
            color: styleRule.style?.color ?? "",
          });
        }
        if (styleRule.cssRules) walk(styleRule.cssRules);
      }
    };
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        walk(sheet.cssRules);
      } catch {
        /* cross-origin sheet */
      }
    }
    return {
      theme: html.dataset.theme,
      colorScheme: rootStyle.getPropertyValue("color-scheme"),
      h1Color: h1 ? getComputedStyle(h1).color : null,
      selectionVar: rootStyle.getPropertyValue("--selection-bg").trim(),
      scrollbarVar: rootStyle.getPropertyValue("--scrollbar-thumb").trim(),
      scrollbarColor: rootStyle.getPropertyValue("scrollbar-color"),
      scrollbarWidth: rootStyle.getPropertyValue("scrollbar-width"),
      pseudo,
      selectionRules,
    };
  });

  console.log("THEME_AUDIT " + JSON.stringify(audit));
  expect(audit.theme).toBe("nocturne");
  expect(audit.colorScheme).toBe("dark");
  expect(audit.selectionVar).toMatch(/^#5c4b2a$/i);
  expect(audit.scrollbarVar.toLowerCase()).toMatch(
    /^(rgba\(\s*240,\s*235,\s*224,\s*0\.24\s*\)|#f0ebe03d)$/,
  );
  expect(audit.selectionRules.length).toBeGreaterThan(0);
  const pseudoBg = audit.pseudo?.backgroundColor ?? "";
  if (
    pseudoBg &&
    pseudoBg !== "rgba(0, 0, 0, 0)" &&
    pseudoBg !== "transparent"
  ) {
    expect(pseudoBg).toMatch(/92,\s*75,\s*42|#5c4b2a/i);
    expect(audit.pseudo?.color ?? "").toMatch(/244,\s*239,\s*228|#f4efe4/i);
  }
  const selectionStyle = audit.selectionRules
    .map((rule) => `${rule.background} ${rule.color}`)
    .join(" ");
  expect(selectionStyle).toMatch(/92,\s*75,\s*42|#5c4b2a|92 75 42/i);
  expect(selectionStyle).toMatch(/244,\s*239,\s*228|#f4efe4|244 239 228/i);
  if (audit.scrollbarColor) {
    expect(audit.scrollbarColor).toMatch(/240,\s*235,\s*224|240 235 224/);
  }
  if (audit.scrollbarWidth) {
    expect(audit.scrollbarWidth).toBe("thin");
  }

  await page.goto("/prayers/nicene-creed");
  await expect(page.locator(".prayer-prose").first()).toBeVisible();
  const proseAudit = await page.evaluate(() => {
    const element = document.querySelector(".prayer-prose");
    let pseudo: { backgroundColor?: string; color?: string; error?: boolean } | null =
      null;
    if (element) {
      try {
        const selection = getComputedStyle(element, "::selection");
        pseudo = {
          backgroundColor: selection.backgroundColor,
          color: selection.color,
        };
      } catch {
        pseudo = { error: true };
      }
    }
    return {
      hasProse: Boolean(element),
      textColor: element ? getComputedStyle(element).color : null,
      selectionVar: getComputedStyle(document.documentElement)
        .getPropertyValue("--selection-bg")
        .trim(),
      pseudo,
    };
  });
  console.log("PROSE_AUDIT " + JSON.stringify(proseAudit));
  expect(proseAudit.hasProse).toBe(true);
  expect(proseAudit.selectionVar).toMatch(/^#5c4b2a$/i);
});
