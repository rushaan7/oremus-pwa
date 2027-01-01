import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  downloadPack,
  getPackStatus,
  readClipBytes,
  removePack,
  validateTtsManifest,
  invalidateTtsCacheIndex,
  type TtsClip,
  type TtsManifest,
} from "../../src/lib/tts/packs";
import { TTS_MANIFEST } from "../../src/lib/tts/controller";

const store = new Map<string, Response>();

beforeEach(() => {
  store.clear();
  invalidateTtsCacheIndex();
  (globalThis as unknown as Record<string, unknown>).caches = {
    open: async () => ({
      match: async (key: string) => store.get(key)?.clone(),
      put: async (key: string, response: Response) => store.set(key, response),
      delete: async (key: string) => store.delete(key),
      keys: async () =>
        [...store.keys()].map((url) => ({ url: "http://x" + url })),
    }),
  };
  Object.defineProperty(globalThis, "navigator", {
    value: { storage: { persist: async () => true } },
    configurable: true,
  });
});

async function sha(buffer: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", buffer);
  return [...new Uint8Array(hash)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function manifest(clips: TtsClip[]): TtsManifest {
  const entries = Object.fromEntries(
    clips.map((clip, index) => [`clip:test:${index}`, clip]),
  );
  return {
    schemaVersion: 2,
    status: "approved",
    cacheName: "oremus-tts-v1",
    packs: {
      p: {
        revision: "rev:test",
        clips: entries,
        cues: { "cue:prayer:test:en:abc": Object.keys(entries) },
      },
    },
  };
}

function twoPackManifest(shared: TtsClip, aOnly: TtsClip, bOnly: TtsClip): TtsManifest {
  return {
    schemaVersion: 2,
    status: "approved",
    cacheName: "oremus-tts-v1",
    packs: {
      a: {
        revision: "rev:a",
        clips: { "clip:shared": shared, "clip:a": aOnly },
        cues: { "cue:prayer:a:en:1": ["clip:shared", "clip:a"] },
      },
      b: {
        revision: "rev:b",
        clips: { "clip:shared": shared, "clip:b": bOnly },
        cues: { "cue:prayer:b:en:1": ["clip:shared", "clip:b"] },
      },
    },
  };
}

describe("packs", () => {
  it("rejects pending", async () => {
    await expect(
      downloadPack("p", {
        ...manifest([{ file: "a.mp3", sha256: "x" }]),
        status: "pending_review",
      }),
    ).rejects.toThrow();
  });

  it("valid stores, bad rejects, missing null", async () => {
    const buffer = new TextEncoder().encode("hi").buffer;
    const good = await sha(buffer);
    const fetchMock = vi.fn(async () => new Response(buffer));
    (globalThis as unknown as Record<string, unknown>).fetch = fetchMock;

    await downloadPack("p", manifest([{ file: "a.mp3", sha256: good, bytes: 2 }]));
    expect(store.size).toBe(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/audio/tts/a.mp3",
      expect.objectContaining({ cache: "no-store" }),
    );

    await expect(
      downloadPack(
        "p",
        manifest([{ file: "b.mp3", sha256: "0".repeat(64), bytes: 2 }]),
      ),
    ).rejects.toThrow();
    expect(store.has("/audio/tts/b.mp3")).toBe(false);
    expect(await readClipBytes({ file: "no.mp3", sha256: good })).toBeNull();
  });

  it("status is answered from the cache index and download re-verifies hashes", async () => {
    const buffer = new TextEncoder().encode("hi").buffer;
    const good = await sha(buffer);
    const pack = manifest([
      { file: "a.mp3", sha256: good, bytes: 2 },
      { file: "b.mp3", sha256: good, bytes: 2 },
    ]);
    store.set("/audio/tts/a.mp3", new Response(buffer));
    store.set("/audio/tts/b.mp3", new Response("bad"));

    await expect(getPackStatus("p", pack)).resolves.toMatchObject({
      state: "installed",
      verified: 2,
      total: 2,
      bytes: 4,
      totalBytes: 4,
    });

    const fetchMock = vi.fn(async () => new Response(buffer));
    (globalThis as unknown as Record<string, unknown>).fetch = fetchMock;
    await expect(downloadPack("p", pack)).resolves.toMatchObject({
      state: "installed",
      verified: 2,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/audio/tts/b.mp3",
      expect.objectContaining({ cache: "no-store" }),
    );
  });

  it("rejects HTTP errors instead of caching an error page", async () => {
    (globalThis as unknown as Record<string, unknown>).fetch = vi.fn(
      async () => new Response("missing", { status: 404 }),
    );
    await expect(
      downloadPack("p", manifest([{ file: "a.mp3", sha256: "0".repeat(64) }])),
    ).rejects.toThrow("download failed (404)");
    expect(store.size).toBe(0);
  });
});

describe("schema v2 ref-counting and upgrade", () => {
  it("deleting pack A preserves shared clips for installed pack B, then B cleans up", async () => {
    const buffer = new TextEncoder().encode("hi").buffer;
    const good = await sha(buffer);
    const shared = { file: "shared.mp3", sha256: good, bytes: 2 };
    const pack = twoPackManifest(
      shared,
      { file: "a.mp3", sha256: good, bytes: 2 },
      { file: "b.mp3", sha256: good, bytes: 2 },
    );
    for (const file of ["shared.mp3", "a.mp3", "b.mp3"]) {
      store.set(`/audio/tts/${file}`, new Response(buffer));
    }
    await removePack("a", pack);
    expect(store.has("/audio/tts/a.mp3")).toBe(false);
    expect(store.has("/audio/tts/shared.mp3")).toBe(true);
    await expect(getPackStatus("b", pack)).resolves.toMatchObject({
      state: "installed",
      verified: 2,
    });
    await removePack("b", pack);
    expect(store.has("/audio/tts/shared.mp3")).toBe(false);
    expect(store.has("/audio/tts/b.mp3")).toBe(false);
  });

  it("v1.3.2 cache upgrades to rosary-core with zero refetches", async () => {
    // Populate the cache exactly as v1.3.2 did: same oremus-tts-v1 bucket,
    // same /audio/tts/<legacy-pack>/<file> paths with the real committed
    // bytes. Schema v2 must report installed with no network fetch at all.
    for (const pack of Object.values(TTS_MANIFEST.packs)) {
      for (const clip of Object.values(pack.clips)) {
        const bytes = readFileSync(
          path.join(process.cwd(), "public/audio/tts", clip.file),
        );
        store.set(`/audio/tts/${clip.file}`, new Response(bytes));
      }
    }
    const fetchMock = vi.fn(async () => new Response("nope"));
    (globalThis as unknown as Record<string, unknown>).fetch = fetchMock;
    expect(TTS_MANIFEST.schemaVersion).toBe(2);
    expect(TTS_MANIFEST.cacheName).toBe("oremus-tts-v1");
    expect(Object.keys(TTS_MANIFEST.packs).sort()).toEqual([
      "rosary-core-en",
      "rosary-core-la",
    ]);
    for (const packId of ["rosary-core-en", "rosary-core-la"]) {
      await expect(getPackStatus(packId, TTS_MANIFEST)).resolves.toMatchObject({
        state: "installed",
        verified: 46,
        total: 46,
      });
      await expect(downloadPack(packId, TTS_MANIFEST)).resolves.toMatchObject({
        state: "installed",
        verified: 46,
      });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("zero-fetch download when every clip is already SHA-verified in cache", async () => {
    const buffer = new TextEncoder().encode("hi").buffer;
    const good = await sha(buffer);
    const pack = manifest([{ file: "a.mp3", sha256: good, bytes: 2 }]);
    store.set("/audio/tts/a.mp3", new Response(buffer));
    const fetchMock = vi.fn(async () => new Response("nope"));
    (globalThis as unknown as Record<string, unknown>).fetch = fetchMock;
    await expect(downloadPack("p", pack)).resolves.toMatchObject({
      state: "installed",
      verified: 1,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("collision gate rejects one text mapping to different synthesis inputs", () => {
    const pack = manifest([
      { file: "a.mp3", sha256: "a", textHash: "t", inputHash: "stress-1" },
      { file: "b.mp3", sha256: "b", textHash: "t", inputHash: "stress-2" },
    ]);
    expect(() => validateTtsManifest(pack)).toThrow(/different synthesis inputs/);
    expect(() => validateTtsManifest(TTS_MANIFEST)).not.toThrow();
  });
});

describe("rites pack", () => {
  const rites = JSON.parse(readFileSync("src/lib/tts/manifest-rites.json", "utf8"));
  const litanies = JSON.parse(readFileSync("src/lib/tts/manifest-litanies.json", "utf8"));
  it("has exact unique clip counts and byte sizes per language", () => {
    const byLang: Record<string, { count: number; bytes: number }> = {};
    const seen = new Set();
    const all = [...Object.values(rites.clips), ...rites.reused.map((r: { clipId: string }) => litanies.clips[r.clipId] ?? rites.clips[r.clipId])];
    for (const c of all) { if (!c || seen.has(c.id)) continue; seen.add(c.id); const b = (byLang[c.lang] ??= { count: 0, bytes: 0 }); b.count++; b.bytes += c.bytes; }
    expect(byLang.en).toEqual({ count: 152, bytes: 6223824 });
    expect(byLang.la).toEqual({ count: 153, bytes: 5616144 });
  });
  it("shares table-blessings-s11-l9 with litanies without duplicating it", () => {
    const entry = rites.reused.find((r: { unitId: string; clipId: string; lang: string }) => r.unitId === "table-blessings-s11-l9" && r.lang === "en");
    expect(entry?.clipId).toBe("aa9541889bc9358f-f55f70c6100a");
    expect(rites.clips[entry!.clipId]).toBeUndefined();
    expect(litanies.clips[entry!.clipId].sha256.startsWith("f55f")).toBe(true);
    expect(litanies.clips[entry.clipId].file.startsWith("en-bm_george/")).toBe(true);
  });
});
