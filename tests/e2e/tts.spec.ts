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
  await expect(audioButton).toHaveText("Download English audio to play");
  await expect(page.getByText(/Audio pending review/)).toHaveCount(0);
  expect(audioRequests).toEqual([]);

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(audioButton).toHaveText("Download English audio to play");

  await context.setOffline(true);
  await page.reload();
  await expect(audioButton).toHaveText("Download English audio to play");
  await page.getByRole("button", { name: "Expand audio player" }).click();
    await page.getByRole("link", { name: "Open Offline Audio" }).click();
  await expect(page).toHaveURL(/\/settings\/audio/);
  await expect(page.getByTestId("offline-audio-panel")).toBeVisible();
  await page.getByTestId("download-pack-en").click();
  await expect(page.getByTestId("offline-audio-panel")).toContainText(
    "You’re offline. Connect to the internet to download this audio pack.",
  );
  await page.goto("/rosary");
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
  await expect(audioButton).toHaveText("Download English audio to play");
  await expect(page.getByTestId("listen-bar")).toBeVisible();
  await page.getByLabel("Aa reading sheet").click();
  await expect(page.getByTestId("voice-panel")).toContainText("Not downloaded");
  await expect(page.getByTestId("voice-panel")).toContainText("George (British English)");
  await page.getByTestId("voice-panel").getByRole("link", { name: /Offline Audio/ }).click();
  await expect(page).toHaveURL(/\/settings\/audio/);
  await expect(page.getByTestId("offline-audio-panel")).toBeVisible();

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
  await expect(page.getByTestId("offline-audio-panel")).toContainText(
    "Total installed audio:",
  );
  await page.goto("/rosary");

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
    .getByRole("button", { name: /Latin\s+Nicola \(Latin\)/ })
    .click();
  await page.waitForTimeout(1500);
  await closeSheet(page);
  await expect(audioButton).toHaveText("Play");
  await audioButton.click();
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
    .getByRole("button", { name: /English\s+George \(British English\)/ })
    .click();
  await page.waitForTimeout(1000);
  await page.getByTestId("voice-panel").getByRole("link", { name: /Offline Audio/ }).click();
  await expect(page).toHaveURL(/\/settings\/audio/);
  await page.getByTestId("remove-pack-en").click();
  await expect(page.getByTestId("voice-pack-en")).toContainText(
    "Not downloaded · 46 clips · 1.94 MiB",
  );
  // Ref-counted remove: Latin pack remains installed.
  await expect(page.getByTestId("voice-pack-la")).toContainText(
    "Installed and verified · 46/46 clips",
  );
  await page.goto("/rosary");
  await expect(audioButton).toHaveText("Download English audio to play");

  await context.setOffline(true);
  await page.getByRole("button", { name: "Expand audio player" }).click();
    await page.getByRole("link", { name: "Open Offline Audio" }).click();
  await page.getByTestId("download-pack-en").click();
  await expect(page.getByTestId("offline-audio-panel")).toContainText(
    "You’re offline. Connect to the internet to download this audio pack.",
  );
  await page.goto("/rosary");
  await expect(
    page.getByRole("button", { name: /Next Bead|Begin Decade|Complete Chaplet/ }),
  ).toBeEnabled();
  expect(errors).toEqual([]);
});

interface AudioSnapshot {
  count: number;
  currentTime: number;
  duration: number;
  paused: boolean;
  ended: boolean;
  src: string;
  readyState: number;
  seekable: number[];
}

async function instrumentAudio(page: Page) {
  await page.addInitScript(() => {
    const NativeAudio = window.Audio;
    const instances: HTMLAudioElement[] = [];
    const playLog: string[] = [];
    Object.defineProperty(window, "__oremusPlayLog", {
      value: playLog,
      configurable: true,
    });
    const InstrumentedAudio = function (src?: string) {
      const audio = new NativeAudio(src);
      const nativePlay = audio.play.bind(audio);
      audio.play = () => {
        playLog.push("play() called");
        const result = nativePlay();
        result.then(
          () => playLog.push("play() resolved"),
          (error: unknown) =>
            playLog.push(
              `play() rejected ${(error as { name?: string })?.name ?? "Error"}: ${(error as { message?: string })?.message ?? String(error)}`,
            ),
        );
        return result;
      };
      instances.push(audio);
      return audio;
    } as unknown as typeof Audio;
    Object.defineProperty(window, "Audio", {
      value: InstrumentedAudio,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(window, "__oremusAudio", {
      value: instances,
      configurable: true,
    });
  });
}

async function printPlayDiagnostic(page: Page) {
  const diagnostic = await page.evaluate(async () => {
    const instances =
      (window as unknown as { __oremusAudio?: HTMLAudioElement[] })
        .__oremusAudio ?? [];
    const audio = instances.at(-1);
    let cacheCount = -1;
    try {
      const cache = await caches.open("oremus-tts-v1");
      cacheCount = (await cache.keys()).length;
    } catch {
      cacheCount = -1;
    }
    return {
      packStatus: document
        .querySelector('[data-testid="voice-pack-en"]')
        ?.textContent?.trim(),
      cacheCount,
      playLog:
        (window as unknown as { __oremusPlayLog?: string[] })
          .__oremusPlayLog ?? [],
      readyState: audio?.readyState,
      networkState: audio?.networkState,
      paused: audio?.paused,
      error: audio?.error
        ? { code: audio.error.code, message: audio.error.message }
        : null,
      currentSrc: audio?.currentSrc,
    };
  });
  console.log(`TTS play diagnostic: ${JSON.stringify(diagnostic)}`);
}

async function audioSnapshot(page: Page): Promise<AudioSnapshot> {
  return page.evaluate(() => {
    const instances =
      (window as unknown as { __oremusAudio?: HTMLAudioElement[] })
        .__oremusAudio ?? [];
    const audio = instances.at(-1);
    if (!audio) throw new Error("TTS audio element was not created");
    return {
      count: instances.length,
      currentTime: audio.currentTime,
      duration: audio.duration,
      paused: audio.paused,
      ended: audio.ended,
      src: audio.currentSrc || audio.src,
      readyState: audio.readyState,
      seekable:
        audio.seekable.length > 0
          ? [audio.seekable.start(0), audio.seekable.end(0)]
          : [],
    };
  });
}

function effectiveAudioTime(totalDuration: number, snapshot: AudioSnapshot) {
  // Manual bead jumps play a Blob slice from the target cue to the end, so
  // the element's own currentTime restarts near zero. The remaining
  // duration identifies the slice offset within the whole Rosary timeline.
  return totalDuration - snapshot.duration + snapshot.currentTime;
}

async function expectAudioAt(
  page: Page,
  totalDuration: number,
  expectedOffset: number,
) {
  await expect
    .poll(
      async () => {
        const snapshot = await audioSnapshot(page);
        if (!Number.isFinite(snapshot.duration)) {
          return Number.POSITIVE_INFINITY;
        }
        return Math.abs(
          effectiveAudioTime(totalDuration, snapshot) - expectedOffset,
        );
      },
      { timeout: 10_000 },
    )
    .toBeLessThan(1.5);
  const snapshot = await audioSnapshot(page);
  expect(snapshot.paused).toBe(false);
  expect(snapshot.ended).toBe(false);
  expect(snapshot.count).toBe(1);
  return snapshot;
}

async function expectAudioAdvances(page: Page, totalDuration: number) {
  const before = effectiveAudioTime(totalDuration, await audioSnapshot(page));
  await page.waitForTimeout(700);
  const after = effectiveAudioTime(totalDuration, await audioSnapshot(page));
  expect(after - before).toBeGreaterThan(0.35);
  expect(after - before).toBeLessThan(1.2);
  return after;
}

test("concurrent downloads stay monotonic and bead seeks move audio", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name.includes("webkit"), "concurrent downloads hang in WebKit"); test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await instrumentAudio(page);

  await page.goto("/rosary");
  const audioButton = page.getByTestId("rosary-audio-button");
  await expect(audioButton).toHaveText("Download English audio to play");
  await page.goto("/settings/audio/");
  await expect(page).toHaveURL(/\/settings\/audio/);
  await expect(page.getByTestId("offline-audio-panel")).toBeVisible();

  let englishRequests = 0;
  let latinRequests = 0;
  await page.route("**/audio/tts/**", async (route) => {
    const isLatin = route.request().url().includes("la-im_nicola");
    const index = isLatin ? latinRequests++ : englishRequests++;
    await new Promise((resolve) =>
      setTimeout(resolve, (isLatin ? 29 : 17) + (index % 4) * 3),
    );
    await route.continue();
  });

  await page.evaluate(() => {
    type Sample = { value: number; max: number; width: number };
    const samples: Record<"en" | "la", Sample[]> = { en: [], la: [] };
    let bothVisible = 0;
    const read = (language: "en" | "la"): Sample | null => {
      const element = document.querySelector<HTMLProgressElement>(
        `[data-testid="download-progress-${language}"]`,
      );
      return element
        ? {
            value: element.value,
            max: element.max,
            width: element.getBoundingClientRect().width,
          }
        : null;
    };
    const timer = window.setInterval(() => {
      const english = read("en");
      const latin = read("la");
      if (english) samples.en.push(english);
      if (latin) samples.la.push(latin);
      if (english && latin) bothVisible += 1;
    }, 10);
    Object.defineProperty(window, "__oremusProgressSampler", {
      value: {
        stop: () => {
          window.clearInterval(timer);
          return { samples, bothVisible };
        },
      },
      configurable: true,
    });
  });

  await page.getByTestId("download-pack-en").click();
  await page.getByTestId("download-pack-la").click();
  await expect(page.getByTestId("voice-pack-en")).toContainText(
    "Installed and verified · 46/46 clips · 1.94 MiB",
    { timeout: 60_000 },
  );
  await expect(page.getByTestId("voice-pack-la")).toContainText(
    "Installed and verified · 46/46 clips · 1.83 MiB",
    { timeout: 60_000 },
  );
  await page.unroute("**/audio/tts/**");

  const progressResult = await page.evaluate(() => {
    const sampler = (
      window as unknown as {
        __oremusProgressSampler: {
          stop: () => {
            samples: Record<
              "en" | "la",
              { value: number; max: number; width: number }[]
            >;
            bothVisible: number;
          };
        };
      }
    ).__oremusProgressSampler;
    return sampler.stop();
  });
  const isWebKit = testInfo.project.name === "webkit-smoke";
  // Linux WebKit does not delay service-worker fetches via page.route, so
  // both progress bars may never be sampled simultaneously there; Chromium
  // keeps the strict overlap/monotonic sampling assertions.
  if (!isWebKit) expect(progressResult.bothVisible).toBeGreaterThan(5);
  for (const language of ["en", "la"] as const) {
    const samples = progressResult.samples[language];
    if (!isWebKit) {
      expect(samples.length).toBeGreaterThan(10);
      expect(samples[0]?.value).toBe(0);
      expect(samples.at(-1)?.value).toBe(46);
    }
    expect(
      samples.every(
        (sample, index) =>
          sample.max === 46 &&
          (index === 0 || sample.value >= samples[index - 1]!.value),
      ),
    ).toBe(true);
    if (samples.length > 1) {
      const widths = samples.map((sample) => sample.width);
      expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(1);
    }
  }

  if (testInfo.project.name === "webkit-smoke") {
    // PR #10 diagnostic: headless Linux WebKit caches all 92 MP3s cleanly
    // (cacheCount: 92) but has no MP3 decode pipeline — play() rejects
    // NotSupportedError / MEDIA_ERR_SRC_NOT_SUPPORTED (error code 4,
    // readyState 0, networkState 3). Keep download monotonicity + Cache API
    // install/remove here; full playback/bead-seek assertions run on Chromium.
    const cacheCount = await page.evaluate(async () => {
      const cache = await caches.open("oremus-tts-v1");
      return (await cache.keys()).length;
    });
    expect(cacheCount).toBe(92);
    await page.getByTestId("remove-pack-en").click();
    await expect(page.getByTestId("voice-pack-en")).toContainText(
      "Not downloaded · 46 clips · 1.94 MiB",
    );
    await expect(page.getByTestId("voice-pack-la")).toContainText(
      "Installed and verified · 46/46 clips",
    );
    const remaining = await page.evaluate(async () => {
      const cache = await caches.open("oremus-tts-v1");
      return (await cache.keys()).length;
    });
    expect(remaining).toBe(46);
    expect(errors).toEqual([]);
    return;
  }

  await page.goto("/rosary");
  await expect(audioButton).toHaveText("Play");
  await audioButton.click();
  try {
    await expect(audioButton).toHaveText("Pause", { timeout: 10_000 });
  } catch (error) {
    await printPlayDiagnostic(page);
    throw error;
  }

  // English opening cue starts from the approved manifest:
  // Sign of the Cross 0, Creed 5.736, Our Father 44.664,
  // Hail Marys 67.800 / 83.784 / 99.768.
  await expect
    .poll(async () => (await audioSnapshot(page)).currentTime, {
      timeout: 10_000,
    })
    .toBeGreaterThan(2);
  const initial = await audioSnapshot(page);
  expect(initial.count).toBe(1);
  expect(initial.paused).toBe(false);
  expect(Number.isFinite(initial.duration)).toBe(true);
  const totalDuration = initial.duration;

  const nextButton = page.getByRole("button", { name: /Next Bead/ });
  const previousButton = page.getByRole("button", { name: "Previous", exact: true });

  await nextButton.click();
  await expect(page.getByText(/Step 2 \//)).toBeVisible();
  const creed = await expectAudioAt(page, totalDuration, 5.736);
  expect(creed.src).not.toBe(initial.src);
  await expectAudioAdvances(page, totalDuration);
  await expect(page.getByText(/Step 2 \//)).toBeVisible();

  await previousButton.click();
  await expect(page.getByText(/Step 1 \//)).toBeVisible();
  await expectAudioAt(page, totalDuration, 0);
  await expectAudioAdvances(page, totalDuration);

  await nextButton.click();
  await nextButton.click();
  await nextButton.click();
  await expect(page.getByText(/Step 4 \//)).toBeVisible();
  await expectAudioAt(page, totalDuration, 67.8);
  await expectAudioAdvances(page, totalDuration);
  await expect(page.getByText(/Step 4 \//)).toBeVisible();

  await page.keyboard.press("p");
  const pocket = page.getByRole("dialog", {
    name: "Pocket Eyes-Free Prayer Mode",
  });
  await expect(pocket).toBeVisible();
  await expect(pocket.getByText(/Step 4 \//)).toBeVisible();

  await pocket
    .getByRole("button", { name: /Tap anywhere to advance/ })
    .click();
  await expect(pocket.getByText(/Step 5 \//)).toBeVisible();
  await expectAudioAt(page, totalDuration, 83.784);
  await expectAudioAdvances(page, totalDuration);

  await pocket.getByRole("button", { name: /Rewind/ }).click();
  await expect(pocket.getByText(/Step 4 \//)).toBeVisible();
  await expectAudioAt(page, totalDuration, 67.8);

  const pocketAdvance = pocket.getByRole("button", {
    name: /Tap anywhere to advance/,
  });
  await pocketAdvance.click();
  await pocketAdvance.click();
  await pocketAdvance.click();
  await expect(pocket.getByText(/Step 7 \//)).toBeVisible();
  await expectAudioAt(page, totalDuration, 115.752);
  await expectAudioAdvances(page, totalDuration);
  await expect(pocket.getByText(/Step 7 \//)).toBeVisible();

  await pocket.getByRole("button", { name: /Exit/ }).click();
  await expect(pocket).toBeHidden();
  await audioButton.click();
  await expect(audioButton).toHaveText("Resume");
  expect(errors).toEqual([]);
});

test("multi-pack offline audio progress, essential playback highlight, ref-counted remove", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));

  await page.goto("/settings/audio");
  await expect(page.getByTestId("offline-audio-panel")).toContainText(
    "Rosary Extras (Litany of Loreto)",
  );
  await expect(page.getByTestId("offline-audio-panel")).toContainText(
    "Essential Prayers",
  );

  await page.getByTestId("download-pack-en").click();
  await expect(page.getByTestId("voice-pack-en")).toContainText(
    "Installed and verified · 46/46 clips",
    { timeout: 60_000 },
  );
  await page.getByTestId("download-pack-prayers-essential-en").click();
  await expect(page.getByTestId("voice-pack-prayers-essential-en")).toContainText(
    /Installed and verified · \d+\/\d+ clips/,
    { timeout: 90_000 },
  );
  await page.getByTestId("download-pack-rosary-extras-en").click();
  await expect(page.getByTestId("voice-pack-rosary-extras-en")).toContainText(
    /Installed and verified · \d+\/\d+ clips/,
    { timeout: 90_000 },
  );

  await expect(page.getByTestId("offline-audio-panel")).toContainText(
    "Total installed audio:",
  );

  // Essential Prayer ListenBar playback + active-line highlight.
  await page.goto("/prayers/nicene-creed");
  const cueButton = page.getByTestId("cue-listen-button");
  await expect(cueButton).toContainText("Listen");
  await cueButton.click();
  await expect(cueButton).toHaveText("Pause", { timeout: 30_000 });
  await expect(page.locator("[data-active-line]")).toHaveCount(1);
  await cueButton.click();
  await expect(cueButton).toHaveText("Resume");

  // Ref-counted remove: essential/extras removal keeps rosary-core installed.
  await page.goto("/settings/audio");
  await page.getByTestId("remove-pack-prayers-essential-en").click();
  await expect(page.getByTestId("voice-pack-en")).toContainText(
    "Installed and verified · 46/46 clips",
  );
  await page.getByTestId("remove-pack-rosary-extras-en").click();
  await expect(page.getByTestId("voice-pack-en")).toContainText(
    "Installed and verified · 46/46 clips",
  );
  expect(errors).toEqual([]);
});

test("rites detail shows the listen bar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/rites");
  await page.getByRole("button", { name: "Blessings" }).click();
  await expect(page.getByRole("link", { name: "Open Blessing of Holy Water" })).toBeVisible();
  for (const slug of ["blessing-of-water", "prayers-for-dying", "table-blessings"]) {
    await page.goto(`/rites/${slug}`);
    const listenBar = page.getByTestId("listen-bar");
    await expect(listenBar).toBeVisible();
    await expect(listenBar.getByRole("button").first()).toBeVisible();
  }
});

test("audio dock has no close button and auto-collapses after inactivity", async ({
  page,
}) => {
  test.setTimeout(30_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/rites/table-blessings");
  const dock = page.getByTestId("listen-bar");
  await expect(dock).toBeVisible();
  await page.getByTestId("audio-dock-expand").click();
  await expect(dock).toHaveAttribute("data-expanded", "true");
  await expect(page.getByRole("button", { name: "Close audio player" })).toHaveCount(0);
  await page.waitForTimeout(8300);
  await expect(dock).toHaveAttribute("data-expanded", "false");
});

test("exorcism detail exposes gender, name, optional Step 6, and a narrow Listen bar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/rites/rite-major-exorcism");
  await expect(page.getByTestId("listen-bar")).toBeVisible();
  await expect(page.getByRole("radio", { name: "Male", exact: true })).toBeVisible();
  await page.getByRole("radio", { name: "Female", exact: true }).click();
  await page.getByLabel("Name (optional — replaces N.)").fill("Maria");
  await expect(page.getByText(/Maria/).first()).toBeVisible();

  const step6 = page.locator("details[data-optional-section='true']").filter({
    hasText: "Step 6",
  });
  await expect(step6).toBeVisible();
  await expect(step6).not.toHaveAttribute("open", "");
  await step6.locator("summary").click();
  await expect(step6).toHaveAttribute("open", "");
});

test("offline audio settings include both exorcism voice rows", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/settings/audio");
  const panel = page.getByTestId("offline-audio-panel");
  await expect(panel).toContainText("Rite of Major Exorcism");
  await expect(panel.locator("[data-testid^='voice-pack-']")).toHaveCount(18);
  for (const lang of ["en", "la"]) {
    await expect(page.getByTestId(`voice-pack-exorcism-${lang}`)).toContainText(
      /Not downloaded · \d+ clips · \d+\.\d+ MiB/,
    );
  }
});
