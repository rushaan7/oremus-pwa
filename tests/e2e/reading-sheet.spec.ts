import { expect, test, type Locator, type Page } from "@playwright/test";

async function expectInsideViewport(page: Page, locator: Locator) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport!.width + 1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport!.height + 1);
  const hit = await locator.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const target = document.elementFromPoint(
      rect.left + rect.width / 2,
      rect.top + rect.height / 2,
    );
    return target === element || element.contains(target);
  });
  expect(hit).toBe(true);
}

async function styleSnapshot(locator: Locator) {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      borderColor: style.borderColor,
      backgroundColor: style.backgroundColor,
      fontWeight: style.fontWeight,
      boxShadow: style.boxShadow,
    };
  });
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 390, height: 664 },
]) {
  test(`Reading sheet scrolls and pack cards clear Safari chrome at ${viewport.width}x${viewport.height}`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.goto("/rosary");
    await expect(page.getByTestId("rosary-audio-button")).toBeVisible();

    const backgroundScroll = await page.evaluate(() => {
      const main = document.querySelector("main")!;
      main.scrollTop = 400;
      return main.scrollTop;
    });
    expect(backgroundScroll).toBeGreaterThan(0);

    await page.getByLabel("Aa reading sheet").click();
    const dialog = page.getByRole("dialog", { name: "Reading" });
    const header = page.getByTestId("bottom-sheet-header");
    const body = page.getByTestId("bottom-sheet-body");
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId("voice-panel")).toBeVisible();

    const sheetBox = await page.getByTestId("bottom-sheet-panel").boundingBox();
    expect(sheetBox).not.toBeNull();
    expect(Math.abs(sheetBox!.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(sheetBox!.width - viewport.width)).toBeLessThanOrEqual(1);
    expect(sheetBox!.height).toBeLessThanOrEqual(
      Math.min(viewport.height * 0.88, 720) + 1,
    );

    const metrics = await body.evaluate((element) => ({
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
      scrollTop: element.scrollTop,
      touchAction: getComputedStyle(element).touchAction,
      overflowY: getComputedStyle(element).overflowY,
      overscrollBehavior: getComputedStyle(element).overscrollBehavior,
    }));
    expect(metrics.scrollHeight).toBeGreaterThanOrEqual(metrics.clientHeight);
    if (viewport.height <= 664) {
      expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);
    }
    expect(metrics.touchAction).toBe("pan-y");
    expect(metrics.overflowY).toBe("auto");
    expect(metrics.overscrollBehavior).toContain("contain");
    await expect(page.getByTestId("bottom-sheet-scroll-fade")).toHaveCSS(
      "opacity",
      metrics.scrollHeight > metrics.clientHeight ? "1" : "0",
    );

    const headerBefore = await header.boundingBox();
    const bodyBox = await body.boundingBox();
    expect(headerBefore).not.toBeNull();
    expect(bodyBox).not.toBeNull();
    await page.mouse.move(
      bodyBox!.x + bodyBox!.width / 2,
      bodyBox!.y + Math.min(180, bodyBox!.height / 2),
    );
    await page.mouse.wheel(0, 500);
    if (metrics.scrollHeight > metrics.clientHeight) {
      await expect
        .poll(() => body.evaluate((element) => element.scrollTop))
        .toBeGreaterThan(0);
    }
    const headerAfter = await header.boundingBox();
    expect(Math.abs(headerAfter!.y - headerBefore!.y)).toBeLessThanOrEqual(1);
    await expect
      .poll(() =>
        page.evaluate(() => document.querySelector("main")!.scrollTop),
      )
      .toBe(backgroundScroll);

    // Compact font stepper and visible selected states in Parchment.
    await expect(page.getByLabel(/Font size \d+/)).toBeVisible();
    const parchment = dialog.getByRole("button", { name: "parchment" });
    const vellum = dialog.getByRole("button", { name: "vellum" });
    const english = dialog.getByRole("button", { name: "English", exact: true }).first();
    const latin = dialog.getByRole("button", { name: "Latin", exact: true }).first();
    await expect(parchment).toHaveAttribute("aria-pressed", "true");
    await expect(english).toHaveAttribute("aria-pressed", "true");
    expect(await styleSnapshot(parchment)).not.toEqual(
      await styleSnapshot(vellum),
    );
    expect(await styleSnapshot(english)).not.toEqual(await styleSnapshot(latin));

    // Selected spoken pack is ordered first.
    const packOrder = await page
      .locator('[data-testid^="voice-pack-"]')
      .evaluateAll((elements) =>
        elements.map((element) => element.getAttribute("data-testid")),
      );
    expect(packOrder).toEqual(["voice-pack-en", "voice-pack-la"]);

    await body.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    await expect(page.getByTestId("bottom-sheet-scroll-fade")).toHaveCSS(
      "opacity",
      "0",
    );
    await expectInsideViewport(page, page.getByTestId("voice-pack-en"));
    await expectInsideViewport(page, page.getByTestId("download-pack-en"));
    await expectInsideViewport(page, page.getByTestId("voice-pack-la"));
    await expectInsideViewport(page, page.getByTestId("download-pack-la"));
    await expect(page.getByTestId("download-pack-en")).toBeEnabled();
    await expect(page.getByTestId("download-pack-la")).toBeEnabled();

    await testInfo.attach(`reading-sheet-${viewport.width}x${viewport.height}`, {
      body: await page.screenshot(),
      contentType: "image/png",
    });

    // Nocturne selected state remains visually distinct.
    await body.evaluate((element) => {
      element.scrollTop = 0;
    });
    const nocturne = dialog.getByRole("button", { name: "nocturne" });
    await nocturne.click();
    await expect(nocturne).toHaveAttribute("aria-pressed", "true");
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.dataset.theme),
      )
      .toBe("nocturne");
    expect(await styleSnapshot(nocturne)).not.toEqual(
      await styleSnapshot(parchment),
    );
    await latin.click();
    await expect(latin).toHaveAttribute("aria-pressed", "true");
    expect(await styleSnapshot(latin)).not.toEqual(await styleSnapshot(english));
  });
}
