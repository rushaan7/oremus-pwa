/// <reference lib="webworker" />
import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from "serwist";
import {
  CacheFirst,
  ExpirationPlugin,
  Serwist,
  NetworkOnly,
  StaleWhileRevalidate,
} from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const buildRevision = process.env.NEXT_PUBLIC_APP_BUILD_ID ?? "0.1.0-phase1";

const rawManifest = self.__SW_MANIFEST ?? [];
const hasOfflineRoute = rawManifest.some((entry) =>
  typeof entry === "string" ? entry === "/~offline" : entry.url === "/~offline",
);

const precacheEntries: (PrecacheEntry | string)[] = hasOfflineRoute
  ? rawManifest
  : [...rawManifest, { url: "/~offline", revision: buildRevision }];

const oremusRuntimeCaching: RuntimeCaching[] = [
  { matcher: ({sameOrigin,url:{pathname}})=>sameOrigin&&(pathname.startsWith("/audio/spike/")||pathname.startsWith("/audio/tts/")), handler: new NetworkOnly() },
  {
    matcher: /^https:\/\/fonts\.(?:gstatic|googleapis)\.com\/.*/i,
    handler: new CacheFirst({
      cacheName: "oremus-google-fonts",
      plugins: [
        new ExpirationPlugin({
          maxEntries: 24,
          maxAgeSeconds: 60 * 60 * 24 * 365,
          maxAgeFrom: "last-used",
        }),
      ],
    }),
  },
  {
    matcher: /\.(?:woff2?|ttf|otf|eot)$/i,
    handler: new CacheFirst({
      cacheName: "oremus-local-fonts",
      plugins: [
        new ExpirationPlugin({
          maxEntries: 24,
          maxAgeSeconds: 60 * 60 * 24 * 365,
          maxAgeFrom: "last-used",
        }),
      ],
    }),
  },
  {
    matcher: ({ sameOrigin, url: { pathname } }) =>
      sameOrigin &&
      (pathname.startsWith("/icons/") ||
        pathname === "/favicon.ico" ||
        pathname === "/favicon.svg"),
    handler: new CacheFirst({
      cacheName: "oremus-icons",
      plugins: [
        new ExpirationPlugin({
          maxEntries: 32,
          maxAgeSeconds: 60 * 60 * 24 * 90,
          maxAgeFrom: "last-used",
        }),
      ],
    }),
  },
  {
    matcher: ({ sameOrigin, url: { pathname } }) =>
      sameOrigin && pathname.startsWith("/data/") && pathname.endsWith(".json"),
    handler: new CacheFirst({
      cacheName: "oremus-data-packs",
      plugins: [
        new ExpirationPlugin({
          maxEntries: 64,
          maxAgeSeconds: 60 * 60 * 24 * 90,
          maxAgeFrom: "last-used",
        }),
      ],
    }),
  },
  {
    matcher: /^https:\/\/litcal\.johnromanodorazio\.com\/api\/.*/i,
    handler: new StaleWhileRevalidate({
      cacheName: "oremus-litcal-api",
      plugins: [
        new ExpirationPlugin({
          maxEntries: 16,
          maxAgeSeconds: 60 * 60 * 24 * 7,
          maxAgeFrom: "last-used",
        }),
      ],
    }),
  },
  ...defaultCache,
];

const serwist = new Serwist({
  precacheEntries,
  precacheOptions: { ignoreURLParametersMatching: [/^v$/, /^b$/, /^c$/, /^slug$/] },
  skipWaiting: false,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: oremusRuntimeCaching,
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

serwist.addEventListeners();
