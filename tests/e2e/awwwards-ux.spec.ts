import { expect, test } from "@playwright/test";

test("home quick access opens search and Pocket Rosary at 390x664", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto("/");

  const quick = page.getByTestId("quick-access");
  await expect(quick).toBeVisible();
  const overflow = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
  }));
  expect(overflow.documentWidth).toBeLessThanOrEqual(overflow.viewportWidth + 1);

  await page.getByTestId("home-quick-search").click();
  const dialog = page.getByRole("dialog", { name: "Search Oremus" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  await page.getByTestId("quick-pocket-rosary").click();
  const pocket = page.getByRole("dialog", {
    name: "Pocket Eyes-Free Prayer Mode",
  });
  await expect(pocket).toBeVisible();
  await expect(page).toHaveURL(/\/rosary(?:\?.*)?$/);
  await pocket.getByRole("button", { name: /Exit/ }).click();
  await expect(pocket).toBeHidden();
});

test("search offers recovery suggestions and category filters at 390x664", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto("/");
  await page.getByRole("button", { name: "Search", exact: true }).first().click();
  const dialog = page.getByRole("dialog", { name: "Search Oremus" });
  const input = dialog.getByRole("combobox", { name: "Search" });
  await input.focus();
  const focusStyle = await dialog.locator(".search-field").evaluate((element) => {
    const field = getComputedStyle(element);
    const inputEl = element.querySelector("input");
    const inputStyle = inputEl ? getComputedStyle(inputEl) : null;
    return {
      borderWidth: field.borderTopWidth,
      borderColor: field.borderTopColor,
      outlineStyle: inputStyle?.outlineStyle ?? null,
    };
  });
  expect(focusStyle.borderWidth).toBe("1px");
  expect(focusStyle.borderColor).not.toBe("rgba(0, 0, 0, 0)");
  expect(focusStyle.outlineStyle).toBe("none");

  await input.fill("qzxqzx");
  await expect(dialog.getByText(/No matches for/)).toBeVisible();
  const suggestions = dialog.getByRole("group", { name: "Search suggestions" });
  await expect(suggestions).toBeVisible();
  await suggestions.getByRole("button", { name: "Exorcism" }).click();
  await expect(input).toHaveValue("Exorcism");
  await expect(
    dialog.getByRole("option", { name: /Rite of Major Exorcism/i }).first(),
  ).toBeVisible();

  const filters = dialog.getByRole("group", {
    name: "Filter results by category",
  });
  await expect(filters).toBeVisible();
  const rites = filters.getByRole("button", { name: "Rites", exact: true });
  await rites.click();
  await expect(rites).toHaveAttribute("aria-pressed", "true");
  await expect(
    dialog.getByRole("option", { name: /Rite of Major Exorcism/i }).first(),
  ).toBeVisible();
});

test("back-to-top appears on a long page and returns to the beginning", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto("/more");
  await expect(
    page.getByRole("heading", { name: "More & Library" }),
  ).toBeVisible();
  await page.waitForTimeout(300);

  const scrolled = await page.evaluate(() => {
    const main = document.querySelector("main");
    if (!main) throw new Error("main scroller missing");
    const max = main.scrollHeight - main.clientHeight;
    main.scrollTop = Math.min(900, Math.max(450, Math.round(max * 0.55)));
    main.dispatchEvent(new Event("scroll"));
    return { scrollTop: main.scrollTop, max };
  });
  expect(scrolled.max).toBeGreaterThan(400);
  expect(scrolled.scrollTop).toBeGreaterThanOrEqual(360);

  const button = page.getByTestId("back-to-top");
  await expect(button).toHaveAttribute("data-visible", "true");
  await button.click();
  await expect
    .poll(
      async () =>
        page.evaluate(() => document.querySelector("main")?.scrollTop ?? 0),
      { timeout: 5000 },
    )
    .toBeLessThan(50);
});

test("library groups the volumes and opens the palette from its search card at 390x664", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto("/more");
  for (const eyebrow of [
    "Prayer & Liturgy",
    "Sacred Reading & Audio",
    "Your Practice",
  ]) {
    await expect(page.getByText(eyebrow, { exact: true })).toBeVisible();
  }
  for (const heading of [
    "Enter the rhythm",
    "Read, listen, return",
    "Keep a quiet record",
  ]) {
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  }

  await page.getByTestId("library-search").click();
  const dialog = page.getByRole("dialog", { name: "Search Oremus" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  await page.getByText("Three gentle ways to begin").click();
  await expect(page.getByRole("link", { name: "Browse voice packs" })).toBeVisible();
});

test("Rosary exposes Pocket Mode directly next to Format at 390x664", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto("/rosary");
  await expect(page.getByTestId("rosary-workspace")).toBeVisible();
  await page.getByTestId("pocket-mode-launch").click();
  const pocket = page.getByRole("dialog", {
    name: "Pocket Eyes-Free Prayer Mode",
  });
  await expect(pocket).toBeVisible();
  await pocket.getByRole("button", { name: /Exit/ }).click();
  await expect(pocket).toBeHidden();

  await page.getByRole("button", { name: /Format/ }).click();
  const format = page.getByRole("dialog", { name: "Rosary format" });
  await expect(format).toBeVisible();
  await expect(format.getByRole("button", { name: /Pocket Mode/ })).toHaveCount(0);
});


test("office day line clears the date selector on phone and desktop", async ({
  page,
}) => {
  for (const viewport of [
    { width: 390, height: 664 },
    { width: 1024, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/office");
    const date = page.getByLabel("Ordo date picker");
    await date.fill("2026-12-30");
    const dayLine = page.getByTestId("office-day-line");
    await expect(dayLine).toBeVisible();
    await expect(dayLine).toContainText(/De die 6 infra octavam Nativitatis/i);
    const lineBox = await dayLine.boundingBox();
    const controlsBox = await page.getByTestId("office-date-controls").boundingBox();
    expect(lineBox).not.toBeNull();
    expect(controlsBox).not.toBeNull();
    expect(controlsBox!.y - (lineBox!.y + lineBox!.height)).toBeGreaterThanOrEqual(8);
  }
});
