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

  it("Nicene Creed chunked MP3s match frame/duration expectations", () => {
    for (const [packId, seconds] of [
      ["prayers-essential-la", 69.792],
      ["prayers-essential-en", 75.432],
    ] as const) {
      const cue = Object.entries(merged.packs[packId]!.cues).find(([k]) =>
        k.startsWith("cue:essential:nicene-creed:"),
      )!;
      expect(cue[1]).toHaveLength(1);
      const clip = merged.packs[packId]!.clips[cue[1][0]!]!;
      expect(clip.durationSec).toBeCloseTo(seconds, 2);
      expect(clip.frameCount).toBe(clip.bytes! / 144);
      expect(clip.durationSec).toBeCloseTo(clip.frameCount! * 0.024, 2);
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
    expect(await uniqueCachedClipBytes(merged)).toEqual({ clips: 189, bytes: 7335504 });
    await removePack("prayers-essential-en", merged);
    expect(await uniqueCachedClipBytes(merged)).toEqual({ clips: 160, bytes: 5074416 });
  });
});
