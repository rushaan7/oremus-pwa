import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  downloadPack,
  getPackStatus,
  readClipBytes,
  type TtsManifest,
} from "../../src/lib/tts/packs";

const store = new Map<string, Response>();

beforeEach(() => {
  store.clear();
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

function manifest(clips: TtsManifest["packs"][string]["clips"]): TtsManifest {
  return {
    schemaVersion: 1,
    status: "approved",
    cacheName: "oremus-tts-v1",
    packs: { p: { clips } },
  };
}

describe("packs", () => {
  it("rejects pending", async () => {
    await expect(
      downloadPack("p", {
        schemaVersion: 1,
        status: "pending_review",
        cacheName: "oremus-tts-v1",
        packs: { p: { clips: [{ file: "a.mp3", sha256: "x" }] } },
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

  it("status counts only SHA-verified clips and download resumes", async () => {
    const buffer = new TextEncoder().encode("hi").buffer;
    const good = await sha(buffer);
    const pack = manifest([
      { file: "a.mp3", sha256: good, bytes: 2 },
      { file: "b.mp3", sha256: good, bytes: 2 },
    ]);
    store.set("/audio/tts/a.mp3", new Response(buffer));
    store.set("/audio/tts/b.mp3", new Response("bad"));

    await expect(getPackStatus("p", pack)).resolves.toMatchObject({
      state: "partial",
      verified: 1,
      total: 2,
      bytes: 2,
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
