import { expect, test, type Page } from "@playwright/test";

async function closeSheet(page: Page) {
  await page.getByLabel("Close sheet").click();
  await page.waitForTimeout(350);
}

test("fresh state prompts download in Aa and offline request errors cleanly", async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  const audioRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/audio/tts/")) audioRequests.push(request.url());
  });

  await page.goto("/rosary");
  const audioButton = page.getByTestId("rosary-audio-button");
  await expect(audioButton).toHaveText("Download English audio in Aa to play");
  await expect(page.getByText(/Audio pending review/)).toHaveCount(0);
  expect(audioRequests).toEqual([]);

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(audioButton).toHaveText("Download English audio in Aa to play");

  await context.setOffline(true);
  await page.reload();
  await expect(audioButton).toHaveText("Download English audio in Aa to play");
  await audioButton.click();
  await expect(page.getByTestId("voice-panel")).toContainText(/You’re offline/);
  await page.getByTestId("download-pack-en").click();
  await expect(page.getByTestId("voice-panel")).toContainText(
    "You’re offline. Connect to the internet to download this audio pack.",
  );
  await closeSheet(page);
  await expect(
    page.getByRole("button", { name: /Next Bead|Begin Decade|Complete Chaplet/ }),
  ).toBeEnabled();
  expect(errors).toEqual([]);
});

test("opt-in packs download, play, persist offline, and remove", async ({
  page,
  context,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));

  await page.goto("/rosary");
  const audioButton = page.getByTestId("rosary-audio-button");
  await expect(audioButton).toHaveText("Download English audio in Aa to play");
  await audioButton.click();
  await expect(page.getByTestId("voice-panel")).toBeVisible();

  await page.route("**/audio/tts/**", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 15));
    await route.continue();
  });
  await page.getByTestId("download-pack-en").click();
  await expect(page.getByTestId("voice-pack-en")).toContainText(
    /Downloading and verifying \d+\/46 clips/,
  );
  await expect(page.getByTestId("voice-pack-en")).toContainText(
    "Installed and verified · 46/46 clips · 1.94 MiB",
    { timeout: 60_000 },
  );
  await page.getByTestId("download-pack-la").click();
  await expect(page.getByTestId("voice-pack-la")).toContainText(
    "Installed and verified · 46/46 clips · 1.83 MiB",
    { timeout: 60_000 },
  );
  await page.unroute("**/audio/tts/**");
  await closeSheet(page);

  await expect(audioButton).toHaveText("Play");
  await audioButton.click();
  await expect(audioButton).toHaveText("Pause");
  await page.waitForTimeout(800);
  await audioButton.click();
  await expect(audioButton).toHaveText("Resume");
  await audioButton.click();
  await expect(audioButton).toHaveText("Pause");

  await page.getByRole("button", { name: /Next Bead/ }).click();
  await page.waitForTimeout(700);
  await expect(audioButton).toHaveText("Pause");

  await page.getByLabel("Aa reading sheet").click();
  await page
    .getByTestId("voice-panel")
    .getByRole("button", { name: /1\.25×/ })
    .click();
  await page
    .getByTestId("voice-panel")
    .getByRole("button", { name: /Latin\s+im_nicola/ })
    .click();
  await page.waitForTimeout(1500);
  await closeSheet(page);
  await expect(audioButton).toHaveText("Pause", { timeout: 30_000 });
  await audioButton.click();
  await expect(audioButton).toHaveText("Resume");

  await page.reload();
  await expect(audioButton).toHaveText("Play");
  await expect(page.getByText(/Latin audio installed and verified/)).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(audioButton).toHaveText("Play");
  await audioButton.click();
  await expect(audioButton).toHaveText("Pause");
  await page.waitForTimeout(700);
  await audioButton.click();
  await expect(audioButton).toHaveText("Resume");
  await context.setOffline(false);

  await page.getByLabel("Aa reading sheet").click();
  await page
    .getByTestId("voice-panel")
    .getByRole("button", { name: /English\s+bm_george/ })
    .click();
  await page.waitForTimeout(1000);
  await page.getByTestId("remove-pack-en").click();
  await expect(page.getByTestId("voice-pack-en")).toContainText(
    "Not downloaded · 1.94 MiB",
  );
  await closeSheet(page);
  await expect(audioButton).toHaveText("Download English audio in Aa to play");

  await context.setOffline(true);
  await audioButton.click();
  await expect(page.getByTestId("voice-panel")).toContainText(/You’re offline/);
  await page.getByTestId("download-pack-en").click();
  await expect(page.getByTestId("voice-panel")).toContainText(
    "You’re offline. Connect to the internet to download this audio pack.",
  );
  await closeSheet(page);
  await expect(
    page.getByRole("button", { name: /Next Bead|Begin Decade|Complete Chaplet/ }),
  ).toBeEnabled();
  expect(errors).toEqual([]);
});
