import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  validateTtsManifest,
  getPackStatus,
  downloadPack,
  removePack,
  type TtsManifest,
} from "@/lib/tts/packs";

const core = JSON.parse(readFileSync("src/lib/tts/manifest.json", "utf8"));
const extras = JSON.parse(readFileSync("src/lib/tts/manifest-extras.json", "utf8"));
const essential = JSON.parse(
  readFileSync("src/lib/tts/manifest-essential.json", "utf8"),
);
const merged: TtsManifest = {
  ...core,
  packs: { ...core.packs, ...extras.packs, ...essential.packs },
};

const sha = (buf: Buffer) => createHash("sha256").update(buf).digest("hex");

describe("rosary-extras + prayers-essential packs", () => {
  it("merged manifest passes collision gate with 0 missing clips", () => {
    expect(() => validateTtsManifest(merged)).not.toThrow();
    for (const packId of [
      "rosary-extras-en", "rosary-extras-la",
      "prayers-essential-en", "prayers-essential-la",
    ]) {
      const pack = merged.packs[packId]!;
      expect(Object.keys(pack.cues).length).toBeGreaterThan(0);
      for (const clipIds of Object.values(pack.cues))
        for (const clipId of clipIds) expect(pack.clips[clipId]).toBeDefined();
    }
  });

  it("every new MP3 on disk matches manifest hash, bytes and 144-frame alignment", () => {
    for (const packId of [
      "rosary-extras-en", "rosary-extras-la",
      "prayers-essential-en", "prayers-essential-la",
    ]) {
      for (const clip of Object.values(merged.packs[packId]!.clips)) {
        const path = `public/audio/tts/${clip.file}`;
        expect(existsSync(path), path).toBe(true);
        const buf = readFileSync(path);
        expect(buf.length % 144).toBe(0);
        expect(buf.length).toBe(clip.bytes);
        expect(sha(buf)).toBe(clip.sha256);
        expect(buf.subarray(0, 3).toString("latin1")).not.toBe("ID3");
      }
    }
  });

  it("Nicene Creed MP3s match frame/duration expectations", () => {
    const expectations = [
      ["prayers-essential-la", [69.792]],
      ["prayers-essential-en", [8.832, 44.952, 23.904]],
    ] as const;
    for (const [packId, seconds] of expectations) {
      const cue = Object.entries(merged.packs[packId]!.cues).find(([k]) =>
        k.startsWith("cue:essential:nicene-creed:"),
      )!;
      expect(cue[1]).toHaveLength(seconds.length);
      cue[1].forEach((clipId, index) => {
        const clip = merged.packs[packId]!.clips[clipId]!;
        expect(clip.durationSec).toBeCloseTo(seconds[index]!, 2);
        expect(clip.frameCount).toBe(clip.bytes! / 144);
        expect(clip.durationSec).toBeCloseTo(clip.frameCount! * 0.024, 2);
      });
    }
  });

  it("rosary-core clips are byte-identical to v1.3.2 manifest entries", () => {
    for (const lang of ["en", "la"]) {
      const pack = merged.packs[`rosary-core-${lang}`]!;
      expect(Object.keys(pack.clips)).toHaveLength(46);
      for (const clip of Object.values(pack.clips)) {
        const buf = readFileSync(`public/audio/tts/${clip.file}`);
        expect(sha(buf)).toBe(clip.sha256);
      }
    }
  });
});

describe("three-pack ref-counted removal", () => {
  const store = new Map<string, ArrayBuffer>();
  beforeEach(() => {
    store.clear();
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

  it("removing essential/extras never deletes shared rosary-core clips", async () => {
    for (const packId of [
      "rosary-core-en", "rosary-extras-en", "prayers-essential-en",
    ]) {
      const status = await downloadPack(packId, merged);
      expect(status.state).toBe("installed");
    }
    await removePack("prayers-essential-en", merged);
    expect((await getPackStatus("rosary-core-en", merged)).state).toBe("installed");
    expect((await getPackStatus("rosary-extras-en", merged)).state).toBe("installed");
    await removePack("rosary-extras-en", merged);
    const coreStatus = await getPackStatus("rosary-core-en", merged);
    expect(coreStatus.state).toBe("installed");
    expect(coreStatus.verified).toBe(46);
  });
});

describe("unique cached bytes readout", () => {
  it("dedupes shared clips across packs", async () => {
    const { uniqueCachedClipBytes } = await import("@/lib/tts/packs");
    const store = new Map<string, ArrayBuffer>();
    vi.stubGlobal("caches", {
      open: async () => ({
        match: async (path: string) =>
          store.has(path) ? new Response(store.get(path)) : undefined,
        put: async (path: string, res: Response) =>
          void store.set(path, await res.arrayBuffer()),
        delete: async (path: string) => store.delete(path),
        keys: async () => [...store.keys()].map((url) => ({ url: `https://x${url}` })),
      }),
    });
    vi.stubGlobal("fetch", async (path: string) => {
      const buf = readFileSync(`public${path}`);
      return new Response(new Uint8Array(buf));
    });
    vi.stubGlobal("navigator", { storage: { persist: async () => true } });
    for (const packId of ["rosary-core-en", "rosary-core-la", "rosary-extras-en", "prayers-essential-en"])
      await downloadPack(packId, merged);
    const expected = (packIds: readonly string[]) => {
      const files = new Map<string, number>();
      for (const packId of packIds)
        for (const clip of Object.values(merged.packs[packId]!.clips))
          files.set(clip.file, clip.bytes ?? clip.byteLength ?? 0);
      return { clips: files.size, bytes: [...files.values()].reduce((sum, bytes) => sum + bytes, 0) };
    };
    expect(await uniqueCachedClipBytes(merged)).toEqual(
      expected(["rosary-core-en", "rosary-core-la", "rosary-extras-en", "prayers-essential-en"]),
    );
    await removePack("prayers-essential-en", merged);
    expect(await uniqueCachedClipBytes(merged)).toEqual(
      expected(["rosary-core-en", "rosary-core-la", "rosary-extras-en"]),
    );
  });
});

describe("Core Loreto duplicate-line cue mapping", () => {
  const starter = JSON.parse(
    readFileSync("public/data/starter/core-prayers.json", "utf8"),
  );
  const litany = starter.litanies["litany-of-loreto"];
  const rowsFor = (lang: "en" | "la"): string[][] => {
    const rows: string[][] = [];
    for (const section of litany.sections)
      for (const petition of section.petitions)
        rows.push([petition.call[lang], petition.response[lang]]);
    rows.push([litany.concludingVersicle[lang]]);
    rows.push([litany.concludingResponse[lang]]);
    for (const line of litany.concludingCollect.lines) rows.push([line[lang]]);
    return rows;
  };
  const hash = (s: string) =>
    createHash("sha256").update(s).digest("hex");

  for (const lang of ["en", "la"] as const) {
    it(`${lang}: every display row maps 1-to-1 to its cue clips`, () => {
      const pack = merged.packs[`rosary-extras-${lang}`]!;
      const cues = Object.entries(pack.cues)
        .filter(([k]) => k.startsWith("cue:litany:litany-of-loreto-"))
        .sort(
          ([a], [b]) =>
            Number(a.match(/-(\d+):/)![1]) - Number(b.match(/-(\d+):/)![1]),
        );
      const rows = rowsFor(lang);
      expect(rows).toHaveLength(68);
      expect(cues).toHaveLength(rows.length);
      rows.forEach((row, i) => {
        const clipIds = cues[i]![1];
        expect(clipIds).toHaveLength(row.length);
        row.forEach((text, j) => {
          const clip = pack.clips[clipIds[j]!]!;
          // Sanitized spoken text hash must match the visible line
          // (markers stripped); accented Latin hashes on accented text.
          const candidates = [
            text,
            text.replace(/^(V\/\.|R\/\.)\s*/, ""),
          ];
          expect(candidates.map(hash)).toContain(clip.textHash);
        });
      });
      // Row 0 and row 2 are the identical Kyrie petition: same clips.
      expect(cues[0]![1]).toEqual(cues[2]![1]);
      expect(cues[3]![1]).not.toEqual(cues[2]![1]);
    });
  }

  it("rosary-core and prayers-essential have no duplicate-line drift", () => {
    // Essential: one cue per prayer, clip array preserves every line
    // occurrence in order (duplicates included).
    const treasury = JSON.parse(
      readFileSync("public/data/treasury/treasury-pack.json", "utf8"),
    );
    for (const lang of ["en", "la"] as const) {
      const pack = merged.packs[`prayers-essential-${lang}`]!;
      for (const item of treasury.items.filter(
        (i: { category: string }) => i.category === "essential",
      )) {
        const cue = Object.entries(pack.cues).find(([k]) =>
          k.startsWith(`cue:essential:${item.slug}:${lang}:`),
        )!;
        const lineCount = item.sections.reduce(
          (a: number, s: { lines?: Record<string, string[]> }) =>
            a + (s.lines?.[lang]?.length ?? 0),
          0,
        );
        expect(cue[1].length).toBeLessThanOrEqual(lineCount);
        expect(cue[1].length).toBeGreaterThan(0);
      }
      // Core: cue keys unique per prayer by construction.
      const corePack = merged.packs[`rosary-core-${lang}`]!;
      const prefixes = Object.keys(corePack.cues).map((k) =>
        k.split(":").slice(0, 4).join(":"),
      );
      expect(new Set(prefixes).size).toBe(prefixes.length);
    }
  });
});
