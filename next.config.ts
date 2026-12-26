import withSerwistInit from "@serwist/next";
import type { NextConfig } from "next";

const buildRevision = process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.OREMUS_BUILD_ID ?? "local";

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
  reloadOnOnline: false,
  additionalPrecacheEntries: ["/","/rosary","/office","/missal","/settings","/settings/audio","/bible","/bible/read","/more","/prayers","/prayers/read","/prayers/sign-of-cross","/prayers/apostles-creed","/prayers/our-father","/prayers/hail-mary","/prayers/glory-be","/prayers/fatima-prayer","/prayers/hail-holy-queen","/prayers/rosary-collect","/prayers/sub-tuum-praesidium","/prayers/st-michael","/prayers/eternal-father","/prayers/sorrowful-passion","/prayers/holy-god-trisagion","/prayers/divine-mercy-closing","/prayers/act-of-contrition","/prayers/seven-sorrows-versicle","/prayers/seven-sorrows-collect","/prayers/angelus","/prayers/regina-caeli","/prayers/morning-offering","/prayers/act-of-faith","/prayers/act-of-hope","/prayers/act-of-charity","/prayers/guardian-angel","/prayers/grace-before-meals","/prayers/grace-after-meals","/prayers/veni-creator","/prayers/veni-sancte-spiritus","/prayers/nicene-creed","/rites","/calendar","/progress","/data/starter/rosary.json","/data/starter/divine-mercy.json","/data/starter/seven-sorrows.json","/data/starter/core-prayers.json","/data/starter/office-starter.json","/data/office/office-pack.json","/data/treasury/treasury-pack.json","/data/bible/catalog.json","/data/bible/starter.json","/manifest.webmanifest","/data/liturgical-calendar.json"].map((url)=>({url,revision:buildRevision})),
});

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; media-src 'self' blob:; connect-src 'self' https://bible.helloao.org https://cdn.jsdelivr.net https://litcal.johnromanodorazio.com" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
        ],
      },
      { source: "/audio/tts/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
  env: {
    NEXT_PUBLIC_APP_BUILD_ID: buildRevision,
  },
};

export default withSerwist(nextConfig);
