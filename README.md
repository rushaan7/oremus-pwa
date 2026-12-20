# Oremus — Daily Office, Rosary & Sacred Scripture

*Orémus.* A production-ready, offline-first Catholic prayer PWA:
Rosary & chaplets, Liturgy of the Hours, Treasury of Prayers, Rituale
blessings, Missal companion and a public-domain Bible reader — in English,
Ecclesiastical Latin, or Parallel. Sacred Editorial Minimalism:
Parchment / Vellum / Nocturne themes, EB Garamond + Inter, rubric crimson,
automatic liturgical colours.

**Zero backend credentials required.** The app builds and runs 100%
standalone and offline-first. All personal data (intentions, notes,
highlights, prayer logs) stays in IndexedDB on the device unless the user
exports a backup or a deployer enables optional Supabase sync.

## Features

- **Today dashboard** — liturgical day (romcal), Pray Right Now hour,
  Rosary resume, Quick Tiles (Mass readings, Angelus/Regina Caeli, Bible,
  Prayers & Rites, prayer log)
- **Rosary tracker** — SVG bead ring, Scriptural Rosary, Pocket eyes-free
  mode, chime/haptics/Wake Lock, intentions, auto-save resume, streaks;
  Divine Mercy & Seven Sorrows chaplets
- **Liturgy of the Hours** — all 8 hours, Ordo, Commons & Propers,
  choir/solo, posture cues, Prayed checkboxes, BYO licensed pack importer.
  Psalmody follows the traditional weekly Psalter (Divinum Officium);
  romcal supplies calendar/season/Psalter-week metadata — disclosed in-app
- **Treasury** — essential prayers, 7 litanies, Benediction, Stations with
  Stabat Mater, private wipeable Examination of Conscience, Rituale
  blessings with full psalms, Missal Ordinary + readings index
- **Bible reader** — DRC + Clementine Vulgate starter offline (Gospels &
  Psalms), WEBC/WEB/KJVA/ASV/BSB packs downloadable book-by-book into
  IndexedDB, exact Vulgate↔Hebrew psalm bridge, highlights/notes/
  bookmarks/cross-references, reading plans, canon/license badges
- **Cmd+K search** — MiniSearch over prayers, rites, feasts, mysteries and
  Bible citations, with æ/œ and accent normalisation (`caelis`, `Ps 50`)
- **PWA** — Serwist service worker, install prompt (Chromium + iOS
  Share → Add to Home Screen), update toast, offline shell
- **Backup/privacy** — validated `.oremus.json` export/import, local PIN
  privacy lock, opt-in reminders (iOS 16.4+ Home Screen required for push)

## Legal / corpus policy

Only public-domain or openly licensed texts. No ICEL, Revised Grail,
NABRE, NIV, ESV, RSV-2CE, NRSV or Nova Vulgata. See `docs/LEGAL.md` for
the full matrix, including the CPDV Canon 825 scholarly note and
WEBC (73 books) vs WEB (66 books).

## Develop

```bash
npm install
npm run dev          # development
npm run typecheck    # tsc --noEmit
npm run lint         # eslint
npm run test         # Vitest unit suite
npm run test:e2e     # Playwright (needs a production build first)
npm run build        # production build (next build --webpack, Serwist)
npm start
```

Data pipelines (raw clones/corpora stay out of git):

```bash
npm run ingest:office    # Divinum Officium -> office pack
npm run ingest:treasury  # Missal/Rituale/Treasury pack
npm run ingest:bibles    # helloao starter subset + catalog
```

## Deploy

### Docker

```bash
docker build -t oremus .
docker run -p 3000:3000 oremus
```

### Vercel

Import the repo, framework preset **Next.js**, build command
`npm run build`, output default. No environment variables are required.
Optional sync: set `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_ANON_KEY`, apply
`supabase/migrations/0001_oremus_snapshots.sql` (Row-Level Security:
users can only read/write their own snapshot row).

## Accessibility & typography notes

WCAG 2.2 AA targets: skip-to-content, visible focus rings, ARIA
landmarks, `lang="la"`/`lang="en"`, Atkinson Hyperlegible option, High
Contrast mode, 44px touch targets, reduced-motion support.

EB Garamond applies a classical Latin `u → v` substitution under
`lang="la"`. Chromium is fixed with `font-language-override: "ENG"`;
WebKit/iOS Safari lacks that property, so `font-feature-settings:
"locl" 0` is applied as the cross-engine fallback in `globals.css`.

## Stack

Next.js App Router · React · TypeScript strict · Tailwind CSS ·
lucide-react · Dexie (IndexedDB) · Zustand · Zod · Serwist PWA ·
MiniSearch · romcal · Vitest · Playwright

## v1.0 final polish notes

- Typography: UI sans is Inter (static weights, normal tracking);
  EB Garamond serif for prayer text.
- Privacy PIN is stored only as a salted SHA-256 hash, never in backups.
- Open Graph image, robots, sitemap, security headers included.
- Vercel: Framework **Next.js**, Build Command `npm run build`
  (`next build --webpack` for Serwist), **no env vars required**.
  `public/sw.js` is gitignored and generated during build.
