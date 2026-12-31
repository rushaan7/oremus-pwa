import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadTtsManifest, TTS_PACK_GROUPS } from "@/lib/tts/manifests";
import { allPackIds, isKnownPackId, packIds } from "@/lib/tts/pack-ids";
import { buildOccurrenceQueue, normalizeSpeakableText } from "@/lib/tts/occurrence-cues";
import { TREASURY_AUDIO_PACKS } from "@/components/treasury/TreasuryViews";
import { buildTimeline } from "@/lib/tts/timeline";
import { resolveSectionLines } from "@/lib/treasury/gender";
import { TreasuryPackSchema } from "@/lib/treasury/schema";
import {
  downloadPack,
  getPackStatus,
  removePack,
  validateTtsManifest,
  invalidateTtsCacheIndex,
  type TtsManifest,
} from "@/lib/tts/packs";

const TREASURY = ["confession", "eucharistic", "stations", "litanies", "rites", "exorcism"] as const;
const sha = (buf: Buffer) => createHash("sha256").update(buf).digest("hex");
const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));

describe("treasury packs wiring", () => {
  it("registers exactly the nine pack groups, including the exorcism row", () => {
    expect(TTS_PACK_GROUPS.map((g) => g.id)).toEqual([
      "rosary-core",
      "rosary-extras",
      "prayers-essential",
      "confession",
      "eucharistic",
      "stations",
      "litanies", "rites",
      "exorcism",
    ]);
    expect(allPackIds).toHaveLength(18);
    for (const pack of TREASURY) {
      expect(packIds[pack]).toEqual({ en: `${pack}-en`, la: `${pack}-la` });
      expect(isKnownPackId(`${pack}-en`)).toBe(true);
      expect(isKnownPackId(`${pack}-la`)).toBe(true);
    }
    expect(isKnownPackId("rites-en")).toBe(true);
  });

  it("merged manifest validates and treasury counts/sizes are exact", async () => {
    const manifest = await loadTtsManifest();
    expect(() => validateTtsManifest(manifest)).not.toThrow();
    // Independent expectation straight from the generator manifests:
    // unique clip IDs per language across new clips plus reused entries,
    // with reused byte counts resolved from whichever pack owns the clip.
    const knownBytes = new Map<string, number>();
    for (const pack of Object.values(manifest.packs))
      for (const [clipId, clip] of Object.entries(pack.clips))
        if (!knownBytes.has(clipId)) knownBytes.set(clipId, clip.bytes ?? clip.byteLength ?? 0);
    let totalClips = 0;
    for (const packName of TREASURY) {
      const raw = readJson(`src/lib/tts/manifest-${packName}.json`);
      for (const lang of ["en", "la"] as const) {
        const expectedIds = new Set<string>();
        for (const [clipId, clip] of Object.entries(raw.clips ?? {}))
          if ((clip as { lang?: string }).lang === lang) expectedIds.add(clipId);
        for (const reused of raw.reused ?? [])
          if (reused.lang === lang) expectedIds.add(reused.clipId);
        const pack = manifest.packs[`${packName}-${lang}`]!;
        expect(pack, `${packName}-${lang}`).toBeDefined();
        expect(new Set(Object.keys(pack.clips))).toEqual(expectedIds);
        const expectedBytes = [...expectedIds].reduce(
          (sum, clipId) => sum + (knownBytes.get(clipId) ?? 0),
          0,
        );
        const actualBytes = Object.values(pack.clips).reduce(
          (sum, clip) => sum + (clip.bytes ?? clip.byteLength ?? 0),
          0,
        );
        expect(actualBytes).toBe(expectedBytes);
        expect(actualBytes).toBeGreaterThan(0);
        expect(pack.revision).toBe(
          `rev:${packName}-${lang}-${expectedIds.size}-${expectedBytes}`,
        );
        totalClips += expectedIds.size;
        for (const clipIds of Object.values(pack.cues))
          for (const clipId of clipIds) expect(pack.clips[clipId]).toBeDefined();
      }
    }
    // Unique per-language clips across the six imported treasury packs.
    expect(totalClips).toBe(2161);
  });

  it("every treasury MP3 on disk matches its manifest hash and bytes", async () => {
    const manifest = await loadTtsManifest();
    const seen = new Set<string>();
    for (const packName of TREASURY) {
      for (const lang of ["en", "la"] as const) {
        for (const clip of Object.values(manifest.packs[`${packName}-${lang}`]!.clips)) {
          if (seen.has(clip.file)) continue;
          seen.add(clip.file);
          const path = `public/audio/tts/${clip.file}`;
          expect(existsSync(path), path).toBe(true);
          const buf = readFileSync(path);
          expect(buf.length, path).toBe(clip.bytes);
          expect(sha(buf), path).toBe(clip.sha256);
        }
      }
    }
    expect(seen.size).toBeGreaterThan(0);
  });
});

describe("treasury ref-counted removal", () => {
  const store = new Map<string, ArrayBuffer>();
  beforeEach(() => {
    store.clear();
    invalidateTtsCacheIndex();
    vi.stubGlobal("caches", {
      open: async () => ({
        match: async (path: string) =>
          store.has(path) ? new Response(store.get(path)) : undefined,
        put: async (path: string, res: Response) =>
          void store.set(path, await res.arrayBuffer()),
        delete: async (path: string) => store.delete(path),
        keys: async () =>
          [...store.keys()].map((url) => ({ url: `https://x${url}` })),
      }),
    });
    vi.stubGlobal("fetch", async (path: string) => {
      const buf = readFileSync(`public${path}`);
      return new Response(new Uint8Array(buf));
    });
    vi.stubGlobal("navigator", { storage: { persist: async () => true } });
  });

  it("removing a treasury pack never deletes clips shared with other packs", async () => {
    const manifest = await loadTtsManifest();
    // Litanies reuse rosary-extras clips; stations reuse rosary-core clips.
    for (const packId of ["rosary-extras-la", "litanies-la", "stations-la", "rosary-core-la"]) {
      const status = await downloadPack(packId, manifest);
      expect(status.state, packId).toBe("installed");
    }
    await removePack("litanies-la", manifest);
    expect((await getPackStatus("rosary-extras-la", manifest)).state).toBe("installed");
    await removePack("stations-la", manifest);
    const core = await getPackStatus("rosary-core-la", manifest);
    expect(core.state).toBe("installed");
    expect(core.verified).toBe(core.total);
  });

  it("preserves shared clips in either removal order across treasury pack references", async () => {
    const manifest = await loadTtsManifest();
    const pairs = [
      ["exorcism-la", "rosary-core-la"],
      ["exorcism-en", "rites-en"],
      ["litanies-la", "rosary-extras-la"],
      ["prayers-essential-en", "rosary-core-en"],
    ] as const;

    for (const [leftId, rightId] of pairs) {
      const left = manifest.packs[leftId]!;
      const right = manifest.packs[rightId]!;
      const sharedId = Object.keys(left.clips).find((id) => right.clips[id]);
      expect(sharedId, `${leftId}/${rightId} shared clip`).toBeDefined();
      const leftOnlyId = Object.keys(left.clips).find((id) => id !== sharedId && !right.clips[id]);
      const rightOnlyId = Object.keys(right.clips).find((id) => id !== sharedId && !left.clips[id]);
      expect(leftOnlyId, `${leftId} unique clip`).toBeDefined();
      expect(rightOnlyId, `${rightId} unique clip`).toBeDefined();
      const shared = left.clips[sharedId!]!;
      const leftOnly = left.clips[leftOnlyId!]!;
      const rightOnly = right.clips[rightOnlyId!]!;

      for (const [firstId, secondId] of [
        [leftId, rightId],
        [rightId, leftId],
      ] as const) {
        store.clear();
        invalidateTtsCacheIndex();
        const scoped: TtsManifest = {
          ...manifest,
          packs: {
            [leftId]: { ...left, clips: { [sharedId!]: shared, [leftOnlyId!]: leftOnly }, cues: {} },
            [rightId]: { ...right, clips: { [sharedId!]: shared, [rightOnlyId!]: rightOnly }, cues: {} },
          },
        };
        for (const clip of [shared, leftOnly, rightOnly]) {
          const bytes = readFileSync(`public/audio/tts/${clip.file}`);
          const buffer = new Uint8Array(bytes.length);
          buffer.set(bytes);
          store.set(`/audio/tts/${clip.file}`, buffer.buffer);
        }

        await removePack(firstId, scoped);
        expect(store.has(`/audio/tts/${shared.file}`), `${firstId} keeps shared`).toBe(true);
        await removePack(secondId, scoped);
        expect(store.has(`/audio/tts/${shared.file}`), `${secondId} releases shared`).toBe(false);
      }
    }
  });
});

describe("occurrence cues", () => {
  it("repeated lines keep distinct occurrence cues for one shared clip", () => {
    const rows = [
      { section: 0, line: 0, text: "Kyrie, eleison." },
      { section: 0, line: 1, text: "Christe, eleison." },
      { section: 1, line: 0, text: "Kyrie, eleison." },
    ];
    const queue = buildOccurrenceQueue({
      pack: "litanies",
      slug: "litany-of-the-saints",
      lang: "la",
      rows,
      clips: {
        kyrie: { file: "litanies-la/kyrie.mp3", sha256: "a" },
        christe: { file: "litanies-la/christe.mp3", sha256: "b" },
      },
      texts: { kyrie: "Kyrie, eleison.", christe: "Christe, eleison." },
      cues: {
        "cue:litanies:litany-of-the-saints-s1-l0:la:deadbeef": ["kyrie"],
      },
    });
    expect(queue).toHaveLength(rows.length);
    expect(queue.map((s) => s.rowIndex)).toEqual([0, 1, 2]);
    expect(queue.map((s) => s.cue)).toEqual([
      "cue:litanies:litany-of-the-saints-s0-l0:la",
      "cue:litanies:litany-of-the-saints-s0-l1:la",
      "cue:litanies:litany-of-the-saints-s1-l0:la",
    ]);
    expect(queue[0]!.clipId).toBe(queue[2]!.clipId);
    expect(new Set(queue.map((s) => s.cue)).size).toBe(3);
  });

  it("every treasury display row resolves to an occurrence step", async () => {
    const manifest = await loadTtsManifest();
    const treasury = readJson("public/data/treasury/treasury-pack.json");
    const categoryToPack: Record<string, string> = {
      confession: "confession",
      eucharistic: "eucharistic",
      stations: "stations",
      litany: "litanies",
      rite: "rites",
    };
    let checked = 0;
    let stations = 0;
    let dropped = 0;
    for (const item of treasury.items) {
      const packName = item.slug === "rite-major-exorcism"
        ? "exorcism"
        : categoryToPack[item.category as string];
      if (!packName) continue;
      for (const lang of ["en", "la"] as const) {
        const rows = item.sections.flatMap(
          (section: { lines?: Record<string, string[]>; variants?: { male: { en: string[]; la: string[] } } }, sectionIndex: number) =>
            (section.variants?.male[lang] ?? section.lines?.[lang] ?? []).map((text: string, line: number) => ({
              section: sectionIndex,
              line,
              text,
              ...(section.variants ? { variant: "male" as const } : {}),
            })),
        );
        if (!rows.length) continue;
        const pack = manifest.packs[`${packName}-${lang}`]!;
        const queue = buildOccurrenceQueue({
          pack: packName,
          slug: item.slug,
          lang,
          rows,
          clips: pack.clips,
          cues: pack.cues,
          texts: pack.texts,
        });
        expect(queue.length, `${item.slug}:${lang} cues=${Object.keys(pack.cues ?? {}).length}`).toBe(rows.filter((row: { cueText?: string; text: string }) => normalizeSpeakableText(row.cueText ?? row.text)).length);
        expect(queue.map((s) => s.rowIndex)).toEqual(rows.flatMap((row: { cueText?: string; text: string }, i: number) => normalizeSpeakableText(row.cueText ?? row.text) ? [i] : []));
        checked += 1;
        dropped += rows.filter((row: { cueText?: string; text: string }) => normalizeSpeakableText(row.cueText ?? row.text)).length - queue.length; // placeholder-only rows (~) are intentionally never queued
        if (packName === "stations") stations += queue.length;
        if (item.slug === "stations-of-the-cross") {
          const s0l2 = queue.find((s) => s.section === 0 && s.line === 2);
          expect(s0l2?.clipId).toBe(
            lang === "en"
              ? "2498fec52c88551e-afddf7225142"
              : "e30f3d6713ac20e5-2c0205da72d4",
          );
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
    expect(dropped).toBe(0);
    expect(stations).toBe(140);
  });

  it("queues male/female, blank/named EN/LA rows with stable cues and complete timelines", async () => {
    const manifest = await loadTtsManifest();
    const treasury = TreasuryPackSchema.parse(readJson("public/data/treasury/treasury-pack.json"));
    const item = treasury.items.find((candidate) => candidate.slug === "rite-major-exorcism")!;
    const clipsByIdFor = (clips: Record<string, { file: string; sha256: string; bytes?: number; byteLength?: number; frameCount?: number; durationSec?: number }>) =>
      Object.fromEntries(Object.entries(clips).map(([id, clip]) => [id, {
        file: clip.file,
        sha256: clip.sha256,
        byteLength: clip.byteLength ?? clip.bytes ?? 0,
        frameCount: clip.frameCount ?? 0,
        durationSec: clip.durationSec ?? 0,
      }]));
    for (const lang of ["en", "la"] as const) {
      const pack = manifest.packs[`exorcism-${lang}`]!;
      for (const gender of ["male", "female"] as const) {
        const name = gender === "male" ? "Michael" : "Maria";
        const rowsFor = (personName: string) =>
          item.sections.flatMap((section, sectionIndex) =>
            resolveSectionLines(section, gender, personName)[lang].map((text, line) => ({
              section: sectionIndex,
              line,
              text,
              cueText: (section.variants?.[gender] ?? section.lines)[lang][line],
              ...(section.variants ? { variant: gender } : {}),
            })),
          );
        const blankRows = rowsFor("");
        const namedRows = rowsFor(name);
        expect(blankRows.some((row) => row.text.includes("N.")), `${gender}:${lang}`).toBe(true);
        expect(namedRows.some((row) => row.text.includes(name)), `${gender}:${lang}`).toBe(true);
        const queueArgs = {
          pack: "exorcism",
          slug: item.slug,
          lang,
          clips: pack.clips,
          cues: pack.cues,
          texts: pack.texts,
        };
        const blankQueue = buildOccurrenceQueue({ ...queueArgs, rows: blankRows });
        const namedQueue = buildOccurrenceQueue({ ...queueArgs, rows: namedRows });
        expect(blankQueue, `${gender}:${lang}`).toHaveLength(blankRows.filter((row) => normalizeSpeakableText(row.cueText ?? row.text)).length);
        expect(namedQueue, `${gender}:${lang}`).toHaveLength(namedRows.filter((row) => normalizeSpeakableText(row.cueText ?? row.text)).length);
        expect(namedQueue.map((step) => step.cue)).toEqual(blankQueue.map((step) => step.cue));
        expect(namedQueue.map((step) => step.clipId)).toEqual(blankQueue.map((step) => step.clipId));

        const { timeline, missing } = buildTimeline(
          namedQueue.map((step) => ({ stepIndex: step.rowIndex, clipIds: [step.clipId] })),
          clipsByIdFor(pack.clips),
        );
        expect(missing, `${gender}:${lang}`).toEqual([]);
        expect(timeline?.cliplessSteps, `${gender}:${lang}`).toEqual([]);
        expect(timeline?.totalDurationSec, `${gender}:${lang}`).toBeGreaterThan(0);
      }
    }
  });
});

describe('treasury manifest timing fields', () => {
  it('maps frames/duration_s to frameCount/durationSec for every treasury clip', async () => {
    const manifest = await loadTtsManifest();
    for (const packName of TREASURY) {
      for (const lang of ['en', 'la'] as const) {
        const pack = manifest.packs[packName + '-' + lang]!;
        expect(pack, packName + '-' + lang).toBeDefined();
        for (const [clipId, clip] of Object.entries(pack.clips)) {
          expect(clip.frameCount, clipId).toBeGreaterThan(0);
          expect(clip.durationSec, clipId).toBeGreaterThan(0);
        }
      }
    }
  });

  it('keeps stations s0-12 frame counts and builds a complete stations timeline', async () => {
    const manifest = await loadTtsManifest();
    for (const [lang, clipId, frameCount] of [['la', 'e30f3d6713ac20e5-2c0205da72d4', 321], ['en', '2498fec52c88551e-afddf7225142', 366]] as const) {
      const pack = manifest.packs['stations-' + lang]!;
      expect(pack.clips[clipId]!.frameCount, lang).toBe(frameCount);
      const stations = manifest.packs['stations-' + lang]!; const steps = Object.values(stations.cues).map((clipIds, stepIndex) => ({ stepIndex, clipIds: clipIds ?? [] })); const result = buildTimeline(steps, Object.fromEntries(Object.entries(stations.clips).map(([id, clip]) => [id, { ...clip, byteLength: clip.byteLength ?? clip.bytes ?? 0, frameCount: clip.frameCount ?? 0, durationSec: clip.durationSec ?? 0 }]))); expect(result.missing, lang).toEqual([]); expect(result.timeline!.cliplessSteps, lang).toEqual([]); expect(result.timeline!.clips, lang).toHaveLength(steps.reduce((n, step) => n + step.clipIds.length, 0));
    }
  });
});

describe("rites listen-bar wiring", () => {
  it("maps ordinary rites and the exorcism slug to their distinct packs", () => {
    expect(TREASURY_AUDIO_PACKS.rite).toBe("rites");
    expect(TREASURY_AUDIO_PACKS["rite-major-exorcism"]).toBe("exorcism");
  });
});

describe('rite of major exorcism', () => {
  it('has 12 steps, optional collapsible rubric-only step 6, and an exorcism-only audio manifest', () => {
    const pack = JSON.parse(readFileSync('public/data/treasury/treasury-pack.json', 'utf8'));
    const item = pack.items.find((i: { slug: string }) => i.slug === 'rite-major-exorcism');
    expect(item?.category).toBe('rite');
    const stepTitles = item.sections.map((s: { titleEn: string }) => s.titleEn).filter((t: string) => t.startsWith('Step '));
    expect(stepTitles).toHaveLength(12);
    const step6 = item.sections.find((s: { titleEn: string }) => s.titleEn.startsWith('Step 6'));
    expect(step6.lines.en).toEqual([]);
    expect(step6.rubricEn).toBeTruthy();
    expect(step6.collapsible).toBe(true);
    expect(step6.optional).toBe(true);
    const collapsible = item.sections.filter((s: { collapsible?: boolean }) => s.collapsible);
    expect(collapsible.length).toBeGreaterThanOrEqual(12);
    expect(collapsible.every((s: { optional?: boolean }) => s.optional)).toBe(true);
    for (const section of item.sections) {
      expect(section.lines.en.length).toBe(section.lines.la.length);
      if (section.rubricEn) expect(section.lines.en.join(' ')).not.toContain(section.rubricEn);
    }
    const all = JSON.stringify(item);
    for (const token of ['Praecipio tibi', 'Oratio I', 'Domnum', 'adiutorio', 'Repelle']) expect(all).toContain(token);
    expect(readFileSync('src/lib/tts/manifest-rites.json', 'utf8')).not.toContain('rite-major-exorcism');
    expect(readJson('src/lib/tts/manifest-exorcism.json').pack).toBe('exorcism');
  });
});
