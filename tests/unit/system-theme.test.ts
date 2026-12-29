import { describe, expect, it, vi } from "vitest";
import { APP_CONFIG } from "@/config/app";
import { useSettingsStore } from "@/lib/store/settings";
import { THEME_INIT_SCRIPT } from "@/lib/theme/init-script";
import {
  resolveStoredTheme,
  resolveThemePreference,
  subscribeToSystemDarkness,
} from "@/lib/theme/system";

function makeMeta(media: string, content: string) {
  return {
    getAttribute(name: string) {
      if (name === "media") return media;
      if (name === "content") return content;
      return null;
    },
    setAttribute(name: string, value: string) {
      if (name === "content") content = value;
    },
    content: () => content,
  };
}

function runBootstrap(opts: { prefersDark: boolean; stored?: unknown }) {
  const props: Record<string, string> = {};
  const root = {
    dataset: {} as Record<string, string>,
    style: {
      colorScheme: "",
      props,
      setProperty(key: string, value: string) {
        props[key] = value;
      },
    },
  };
  const metas = [
    makeMeta("(prefers-color-scheme: light)", APP_CONFIG.themes.parchment.background),
    makeMeta("(prefers-color-scheme: dark)", APP_CONFIG.themes.nocturne.background),
  ];
  const doc = {
    documentElement: root,
    querySelectorAll(selector: string) {
      return selector.includes("theme-color") ? metas : [];
    },
  };
  const win = {
    matchMedia(query: string) {
      return {
        matches: query.includes("dark") ? opts.prefersDark : !opts.prefersDark,
      };
    },
    localStorage: {
      getItem() {
        return opts.stored === undefined ? null : JSON.stringify(opts.stored);
      },
    },
    sessionStorage: { getItem: () => null },
  };
  new Function("window", "document", THEME_INIT_SCRIPT)(win, doc);
  return { root, metas };
}

describe("system color scheme resolution", () => {
  it("defaults with no saved preference: dark OS -> nocturne, light OS -> light default", () => {
    expect(resolveStoredTheme({}, true)).toEqual({
      themePreference: "system",
      theme: "nocturne",
    });
    expect(resolveStoredTheme({}, false)).toEqual({
      themePreference: "system",
      theme: "parchment",
    });
  });

  it("preserves an explicit manual Light choice even when the OS is dark", () => {
    expect(resolveStoredTheme({ theme: "parchment" }, true)).toEqual({
      themePreference: "parchment",
      theme: "parchment",
    });
    expect(
      resolveStoredTheme(
        { theme: "parchment", themePreference: "parchment" },
        true,
      ),
    ).toEqual({ themePreference: "parchment", theme: "parchment" });
    expect(
      resolveStoredTheme({ theme: "nocturne", themePreference: "nocturne" }, false),
    ).toEqual({ themePreference: "nocturne", theme: "nocturne" });
  });

  it("re-resolves System when the OS appearance changes", () => {
    expect(resolveThemePreference("system", true)).toBe("nocturne");
    expect(resolveThemePreference("system", false)).toBe("parchment");

    const before = useSettingsStore.getState();
    try {
      useSettingsStore.setState({
        themePreference: "system",
        theme: "parchment",
      });
      useSettingsStore.getState().syncSystemTheme(true);
      expect(useSettingsStore.getState().theme).toBe("nocturne");
      useSettingsStore.getState().syncSystemTheme(false);
      expect(useSettingsStore.getState().theme).toBe("parchment");

      useSettingsStore.getState().setTheme("parchment");
      useSettingsStore.getState().syncSystemTheme(true);
      expect(useSettingsStore.getState().themePreference).toBe("parchment");
      expect(useSettingsStore.getState().theme).toBe("parchment");
    } finally {
      useSettingsStore.setState({
        theme: before.theme,
        themePreference: before.themePreference,
      });
    }
  });

  it("subscribes to live matchMedia changes and unsubscribes", () => {
    const listeners: ((event: { matches: boolean }) => void)[] = [];
    const remove = vi.fn();
    vi.stubGlobal("window", {
      matchMedia: () => ({
        matches: false,
        addEventListener: (
          _type: string,
          listener: (event: { matches: boolean }) => void,
        ) => listeners.push(listener),
        removeEventListener: remove,
      }),
    });
    try {
      const handler = vi.fn();
      const unsubscribe = subscribeToSystemDarkness(handler);
      listeners[0]!({ matches: true });
      expect(handler).toHaveBeenCalledWith(true);
      unsubscribe();
      expect(remove).toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("pre-paint theme bootstrap", () => {
  it("applies nocturne before first paint when no override exists and OS is dark", () => {
    const { root, metas } = runBootstrap({ prefersDark: true });
    expect(root.dataset.theme).toBe("nocturne");
    expect(root.style.colorScheme).toBe("dark");
    expect(metas[1]!.content()).toBe(APP_CONFIG.themes.nocturne.background);
  });

  it("applies the light default before first paint on a light OS", () => {
    const { root, metas } = runBootstrap({ prefersDark: false });
    expect(root.dataset.theme).toBe("parchment");
    expect(root.style.colorScheme).toBe("light");
    expect(metas[0]!.content()).toBe(APP_CONFIG.themes.parchment.background);
  });

  it("keeps a saved manual theme and updates the meta theme-color", () => {
    const { root, metas } = runBootstrap({
      prefersDark: true,
      stored: { state: { theme: "parchment" }, version: 0 },
    });
    expect(root.dataset.theme).toBe("parchment");
    expect(root.style.colorScheme).toBe("light");
    expect(metas.every((meta) => meta.content() === APP_CONFIG.themes.parchment.background)).toBe(true);
  });

  it("honours a saved explicit System preference against the current OS", () => {
    const dark = runBootstrap({
      prefersDark: true,
      stored: { state: { themePreference: "system", theme: "parchment" }, version: 0 },
    });
    expect(dark.root.dataset.theme).toBe("nocturne");
    const light = runBootstrap({
      prefersDark: false,
      stored: { state: { themePreference: "system", theme: "nocturne" }, version: 0 },
    });
    expect(light.root.dataset.theme).toBe("parchment");
  });
});
