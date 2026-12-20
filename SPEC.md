# Oremus — Master Engineering & Design Specification

## Role & Mission

You are a Principal Full-Stack Architect, PWA Engineer, Editorial UI/UX Designer, and Liturgical Software Specialist. Your mission is to design, architect, and build **Oremus**—a **production-ready, offline-first Catholic Prayer, Rosary, Liturgy of the Hours (Breviary), Rites, and Open-Source Bible Progressive Web App (PWA)**, conceptually comparable to **iBreviary** in completeness, but drastically superior in minimalist aesthetics, typography, tactile prayer UX, speed, offline reliability, and modern web engineering.

## Central Brand & Identity Config (`src/config/app.ts`)

Store all branding tokens in `src/config/app.ts` so they remain consistent everywhere:
- **Project folder / repo:** `oremus-pwa`
- **App name & PWA `short_name`:** `Oremus`
- **Full PWA `name` / document title:** `Oremus — Daily Office, Rosary & Sacred Scripture`
- **Meta description:** `Offline-first Rosary, Liturgy of the Hours, Rites, and public-domain Catholic Bible in English and Ecclesiastical Latin.`
- **Storage key prefix:** `oremus_`
- **IndexedDB database name:** `oremus-db`
- **Backup export filename pattern:** `oremus-backup-YYYY-MM-DD.oremus.json` (accepting `.oremus.json` and `.json` on import)
- **Wordmark:** `OREMUS` in subtle small-caps or uppercase with generous letter-spacing (`tracking-[0.18em]`), deep charcoal ink (`#1C1B19`) on Parchment (`#FAF8F3`) and warm ivory-silver (`#E8E4DC`) on Nocturne (`#0E0E0F`)—zero shadows, glows, or fake embossing.
- **PWA App Icons (`192×192`, `512×512`, maskable, favicon, `apple-touch-icon`):** Flat, centered thin-line cross or simple geometric `O` ring in deep charcoal/black (with optional tiny Rubric Crimson `#8E2424` accent dot) on a solid `#FAF8F3` cream square—plus a matching dark-mode variant (`#0E0E0F` background with crisp silver-ivory linework).
- **Splash & Empty States:** Single-line Latin whisper beneath the mark—*Orémus* (respecting the accent toggle)—with generous breathing room.

---

## 1. Aesthetic & Design Philosophy ("Sacred Editorial Minimalism")

Design the interface as if a finely typeset monastic breviary met **Linear** and **Apple Books**. Avoid every cliché of legacy religious apps (no cheesy glows, cluttered grids, loud gradients, heavy drop shadows, bevels, stock-photo wallpapers, banner ads, or crowded toolbars).

### Visual Direction & Tokens
- **Themes (3 built-in, zero flicker on load):**
  1. **Parchment (Light default):** Warm off-white/cream paper surface (`#FAF8F3`), elevated card `#F3EFE6`, deep charcoal ink (`#1C1B19`), muted slate secondary (`#64615B`), crisp `1px` hairline borders (`#E4DFD4`).
  2. **Vellum (Sepia reading mode):** Soft aged-paper tint (`#F2E9D8`), warm brown-black ink (`#2B2118`).
  3. **Nocturne (True Dark OLED):** Deep obsidian/charcoal (`#0E0E0F`), elevated surface (`#161618`), warm ivory-silver ink (`#E8E4DC`), muted stone secondary (`#959088`), subtle `1px` hairline borders (`#262629`).
- **Typography:**
  - **Prayer & Scripture Text (Primary Reading):** Classical optical-size serif (`EB Garamond` or `Cormorant Garamond` / `Newsreader` fallback) loaded cleanly via `next/font/google` with self-hosted caching, italic support for rubrics/antiphons, small-caps styling for liturgical titles and `LORD`, and true drop-caps or subtly elevated initial verse numbers.
  - **UI Chrome, Navigation & Controls:** Clean geometric humanist sans (`Inter` or `DM Sans`), tabular numerals (`tabular-nums`) for bead counters, psalm numbers, timestamps, and streaks.
  - **Reading comfort:** Optimal line length (`max-w-[65ch]`), adjustable font size (`14px`–`28px`), line height presets (Compact / Book / Airy), optional reading-focus mode that auto-hides chrome on scroll.
- **Liturgical Color System (Restrained & Dignified):**
  - Subtle **3px ribbon/accent indicator**, liturgical season pill dot, and tiny active tab marker automatically tinted to the day's liturgical color: **Ordinary Green** (`#2D5A3D`), **Advent/Lent Violet** (`#543864`), **Feast/Easter White-Gold** (`#9A7B3E`), **Martyr/Pentecost Red** (`#8B2626`), **Gaudete/Laetare Rose** (`#9E5A6B`), **Requiem Charcoal/Black** (`#2E2E30`).
- **Liturgical Rubric Typography:**
  - Muted Rubric Crimson (`#8E2424` in light, `#CF6A60` in dark) reserved strictly for ceremonial instructions, `V/.` & `R/.` markers, `Ant.`, `†` (flex/sign of the cross/bow), `*` (half-verse chant/breath pause), and structural labels.
- **Flat Print-Ready Craft:** Crisp borders, generous whitespace, calm spring/opacity transitions (`framer-motion` or CSS transitions strictly respecting `prefers-reduced-motion`). No floating ad slots, pop-up clutter, or noisy gamification badges.

---

## 2. Tech Stack & Production Architecture

Build cleanly with strict typing and modular separation of concerns:

- **Framework:** Next.js (App Router) + React + TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`)
- **Styling:** Tailwind CSS + CSS custom properties for semantic theme/liturgical tokens + accessible headless primitives (Radix UI / shadcn/ui heavily customized to match our flat editorial system)
- **Icons:** `lucide-react` (thin `1.5px` stroke for elegance) + custom minimal inline SVG marks (Cross, Rosary beads, liturgical symbols)
- **State & Local-First Storage:**
  - `Dexie.js` (IndexedDB, database name `oremus-db`) for large offline datasets (downloaded Bible packs, search indexes, prayer histories, Rosary sessions, highlights, notes, bookmarks, cached liturgical days)
  - `Zustand` (with persistence middleware prefixed `oremus_`) for lightweight UI state (active language mode, font settings, theme, Wake Lock, audio/haptics prefs)
- **Validation:** `Zod` schemas for all API responses, JSON prayer packs, user backups, and BYO imports
- **PWA / Offline Engine:** `@serwist/next` + `serwist` with typed `src/app/sw.ts`, `src/app/manifest.ts`, precached app shell, `CacheFirst` for fonts/icons/Bible chunks/audio cues, `StaleWhileRevalidate` for optional remote calendar validation, and a dedicated `/~offline` fallback page
- **Client-Side Full-Text Search:** `MiniSearch` or `FlexSearch` indexed locally per downloaded Bible/prayer pack for instant zero-latency offline `Cmd+K` / `/` search
- **Optional Cloud Sync (Zero-Dependency Default):** Define a clean `SyncRepository` interface. The app must run **100% standalone with zero backend/env keys required**. Provide an optional Supabase adapter (Auth + Postgres schema with Row-Level Security) activated only if env vars are present.
- **Testing:** `Vitest` (unit tests for liturgical calculations, psalm numbering mapper, Rosary state machine, JSON import validator) + `Playwright` (critical E2E flows: offline reload, language toggle, completing a Rosary decade, switching Bible versions, installability check)

---

## 3. Data Sources, Legal Compliance & Anti-Hallucination Rules (CRITICAL)

Do **not** scrape, hardcode, bundle, or fabricate **copyrighted** liturgical or biblical translations. Specifically:
- **NEVER include copyrighted ICEL English texts** (modern Liturgy of the Hours / Roman Missal / post-1970 Rites), **Revised Grail Psalms**, **NABRE**, **RSV-2CE**, **NRSV**, **NIV**, **ESV**, or the **Nova Vulgata** (copyrighted by the Vatican).

Instead, architect strictly around **verified public-domain / open-source corpora** plus a **Bring-Your-Own (BYO) Licensed Pack importer**:

### A. Liturgical Calendar Engine
- **Primary (Offline/Local):** Integrate `romcal` (MIT-licensed TypeScript library; `romcal@dev` with `@romcal/calendar.general-roman@dev` plus configurable national/regional calendars) to compute feasts, solemnities, memorials, seasons, liturgical colors, Holy Days, and Psalter Weeks I–IV right inside the browser.
- **Optional Remote Cross-Check / REST Adapter:** Include a typed client adapter for `LiturgicalCalendarAPI` (`https://litcal.johnromanodorazio.com/api/v5/calendar`) supporting JSON/ICS, English/Latin locales, and national/diocesan overrides, cached gracefully for offline use.

### B. Liturgy of the Hours, Commons, Propers & Rites Engine
- Build a **pluggable `LiturgicalSourceAdapter`** supporting two clear editions:
  1. **Traditional Roman Breviary & Missal (Complete Public-Domain Core):** Write a clean ingestion/parser script (`scripts/ingest-divinum-officium.ts`) targeting the MIT-licensed **`DivinumOfficium/divinum-officium`** repository data structure (`web/www/horas/` and `web/www/missa/`, UTF-8 bracket-sectioned text files) to produce normalized, strongly-typed JSON packs for Latin and English (1962 / traditional schema, Propers, Commons, Psalms, Hymns, Rites).
  2. **Post-Vatican II Calendar + Public-Domain Prayer / BYO Pack Mode:** Pair `romcal` dates/ranks/Psalter weeks with public-domain texts (**Douay-Rheims** / **WEB Catholic** / **Clementine Vulgate** readings & psalms, public-domain **ICET 1975 / ELLC 1988** ordinary texts such as *Nunc Dimittis*, *Sanctus/Benedictus*, *Sursum Corda*, and traditional public-domain hymns/collects). Provide a clean **JSON Pack Import UI** so users can optionally upload their own licensed local Liturgy of the Hours JSON pack without touching source code.
- **Transparency Rule:** Clearly badge the liturgical source and translation license inside Settings and every footer (e.g., *Public Domain · Traditional Roman Rite / Douay-Rheims & Clementine Vulgate*).

### C. Open-Source / Public-Domain Bible Library
Build an ingestion script (`scripts/ingest-bibles.ts`) plus on-demand client pack loader that pulls from open, public-domain sources:
- **Bundled / Offline-Downloadable Source Adapters:**
  - **`scrollmapper/bible_databases`** (MIT repo/tooling — JSON/SQL exports plus `cross_references` table and `bible_databases_deuterocanonical`)
  - **`bible.helloao.org`** (AO Lab Free Use Bible API — zero API keys, no usage limits, permanent offline caching permitted; filter & label each translation strictly by its individual license metadata)
  - Optional fallback lookup adapter for **`wldeh/bible-api`** CDN JSON (`https://cdn.jsdelivr.net/gh/wldeh/bible-api/bibles/...`)
  - *(Do NOT hammer rate-limited APIs like `bible-api.com` to bulk-download entire Bibles.)*
- **Target Translation Catalog (with explicit Canon & Status badges):**
  1. **Douay-Rheims Bible, Challoner Revision (`DRC`)** — English · 73-book Catholic Canon · Public Domain *(recommended default paired with Latin)*
  2. **Clementine Vulgate 1592 (`VulgClementine`)** — Ecclesiastical Latin · 73-book Catholic Canon · Public Domain *(supports optional Hetzenauer 1914 variant)*
  3. **Catholic Public Domain Version (`CPDV`)** — Modern English (from Vulgate) · 73-book Catholic Canon · Public Domain *(explicitly include a neutral scholarly note: lacks formal ecclesiastical imprimatur per Canon 825)*
  4. **World English Bible — Catholic Edition (`WEBC`)** — Modern English · 73-book Catholic Canon · Public Domain *(explicitly note standard `WEB` is 66 books)*
  5. **Berean Standard Bible (`BSB`)** — Modern English · 66-book Canon · Public Domain (CC0)
  6. **American Standard Version 1901 (`ASV`)** — Formal English · 66-book Canon · Public Domain
  7. **King James Version + Apocrypha (`KJVA`)** — Classic English · 66 + Apocrypha · Public Domain
  8. **Young's Literal Translation (`YLT`)** — Literal English · 66-book Canon · Public Domain
  9. **Open English Bible (`OEB`)** — Contemporary English · 66-book Canon · Public Domain
- **Initial Bundle Performance Rule:** Ship the app lightweight. Bundle a **compact starter pack** (essential Rosary prayers, core Daily Office ordinary, Marian antiphons, core devotions in English & Latin) so the app works immediately on first load, and let users download/remove full Bible packs and extended liturgical corpora individually into IndexedDB with a live **Storage Manager** (shows MB used per pack).

---

## 4. Complete Feature Specifications

### 4.1 Global Language & Ecclesiastical Latin Engine
- Persistent instant segmented control accessible from every reading view and command palette:
  - **English**
  - **Latine (Ecclesiastical Latin)**
  - **Parallel (Side-by-Side desktop / Stacked alternating mobile)** with synchronized verse/stanza alignment
- **Ecclesiastical Latin Aids (toggleable):**
  - **Stress/accent marks** on polysyllabic words (e.g., *Glória*, *Benedícta*, *Dóminus*) — toggleable pure text vs. accented liturgical text
  - **Tap-for-pronunciation popover** for difficult ecclesiastical phrases (Church/Roman pronunciation rules: `c` before `e/i/ae/oe` = *ch*, `gn` = *ny*, `ti` before vowel = *tsee*, `ae/oe` = *eh*)
  - **Proper HTML lang attributes** (`lang="la"` on Latin spans, `lang="en"` on English spans) so screen readers and browser TTS announce text accurately
  - **Audio / Chant Hook:** Clean audio player bar abstraction supporting optional user-supplied/public-domain MP3/OGG Gregorian chant & Web Speech API TTS fallback (never hardcode broken audio URLs)
- **Display Toggles:** Show/hide rubrics, `V/.`/`R/.` cues, chant/breath pause asterisks (`*`) and flex daggers (`†`), verse numbers, and **dual Psalm numbering** (e.g., *Psalm 50 [Vulgate] / 51 [Hebrew]*).

### 4.2 Home / "Today" Dashboard
A calm, scannable daily sanctuary — no clutter:
- Header displaying civil date, liturgical day title, Feast/Rank badge, liturgical season dot, and Psalter Week.
- **Smart "Pray Right Now" Card:** Auto-suggests the appropriate Hour based on local clock time (e.g., Lauds in morning, **Terce** ~9 AM, **Sext** ~12 PM, **None** ~3 PM, Vespers evening, Compline at night) with one-tap start.
- **Resume Card:** Automatically surfaces any unfinished Rosary (e.g., *"Sorrowful Mysteries · 3rd Decade, Hail Mary 6/10"*), in-progress Breviary Hour, or last-read Bible chapter.
- **Today's Rosary Card:** Auto-highlights the traditional weekday mystery set (Mon/Sat Joyful, Tue/Fri Sorrowful, Wed/Sun Glorious, Thu Luminous — respecting seasonal overrides and offering a switch for Traditional 15-decade schedule).
- **Quick Tiles:** Daily Mass Readings / Missal Companion · Angelus / Regina Caeli (auto-switched in Eastertide) · Bible · Prayers & Rites · Private Streak / Prayer Log.

### 4.3 Advanced Rosary Tracker
- **Mystery Sets:** Joyful, Sorrowful, Glorious, Luminous, plus an optional **Traditional 15-Decade (3-set)** schedule toggle (excluding Luminous).
- **Modes:**
  - **Standard Mode** (opening prayers, 5 decades, closing prayers)
  - **Scriptural Rosary Mode** (displays a concise Scripture verse matched to every single bead, pulled dynamically from the user's chosen Bible version — English, Latin, or Parallel!)
  - **Contemplative / Eyes-Free Pocket Mode** (minimal giant tap surface — tap anywhere to advance, long-press or swipe back to rewind, haptic pulse via Vibration API on every Hail Mary and double-pulse on Mystery/Glory Be transitions, optional soft bell chime synthesized safely via Web Audio API with zero external downloads!)
- **Interactive Chaplet Visualization:** Clean minimalist SVG Rosary ring/bead chain showing completed, active, and remaining beads. Clicking any bead jumps directly to it. Support **keyboard controls** (`Space`/`ArrowRight` = next bead, `ArrowLeft` = previous bead, `M` = mute chime).
- **Complete Prayers Included (English & Ecclesiastical Latin):** Sign of the Cross, Apostles' Creed, Our Father, 3 Hail Marys (for Faith, Hope, Charity), Glory Be, O My Jesus (Fatima Prayer — toggleable for traditionalists), Opening Mystery Fruit & short meditation per decade, Hail Holy Queen (*Salve Regina*), Concluding Rosary Collect, *Sub Tuum Praesidium* (optional), St. Michael Prayer (optional), Litany of Loreto (optional).
- **Extensible Chaplet Engine:** Data-driven schema so additional chaplets work identically out of the box (include **Divine Mercy Chaplet** and **Seven Sorrows Chaplet** as ready presets).
- **Persistence & Reflection:** Auto-saves exact bead index, elapsed duration, and private prayer intention text on every tap. Tracks completion history, calm calendar heatmap, current/longest streak, and personal intentions log (marked *Pending / Answered* — 100% local private by default).

### 4.4 Full Liturgy of the Hours (Divine Office / Breviary)
- **Complete Coverage of Hours:**
  - Invitatory (Psalm 94/95 with seasonal antiphon)
  - Office of Readings / Matins (Nocturns, Te Deum toggle for Sundays/Feasts outside Lent)
  - Morning Prayer (Lauds — with *Benedictus*)
  - **Daytime Prayer:** **Terce** (Mid-Morning), **Sext** (Midday), **None** (Mid-Afternoon) — smart-selected by current time, with manual selector
  - Evening Prayer (Vespers — with *Magnificat*)
  - Night Prayer (Compline — Examen prompt, *Nunc Dimittis*, auto-selected seasonal Marian Antiphon: *Alma Redemptoris Mater*, *Ave Regina Caelorum*, *Regina Caeli*, *Salve Regina*)
- **Liturgical Completeness:**
  - **Ordo / Calendar Picker:** Navigate any past or future date to preview/pray that day's Office, showing feast rank, precedence notes, commemorations, liturgical color, and week of Psalter.
  - **Commons & Propers:** Full navigation for Commons (Apostles, Martyrs, Pastors/Bishops, Doctors, Virgins, Holy Men & Women, Blessed Virgin Mary, Dedication of a Church, Office of the Dead), Temporal Proper, Sanctoral Proper, and **Psalter Weeks I–IV**.
  - **Order & Rubric Options:** Solo recitation vs. Choir/Communal mode (`V/.` & `R/.` labels, alternate dominical endings), toggleable posture/gesture cues (stand, sit, kneel, bow at *Gloria Patri*, Sign of the Cross at Gospel Canticles), **traditional vs. contemporary concluding rites**.
  - **Daytime Reading Flow Helpers:** Show clear **"Prayed"** checkboxes per Hour for the day, **missed-hour gentle notice** (no guilt-tripping — just quick access to earlier Hours today, e.g., praying Terce/Sext/None together or catching up), and **bookmark/scroll-position resume**.
  - **Scripture Cross-Links:** Every psalm, canticle, and short/long reading links directly into the full Bible chapter in the Bible Reader.

### 4.5 Treasury of Prayers, Commons, Litanies & Rites (Complete iBreviary Alternative)
Clean, searchable, well-categorized library with favorites/pinning & instant English/Latin parallel toggle:
- **Essential & Daily Prayers:** Pater Noster, Ave Maria, Gloria Patri, Credo (Apostles' & Nicene), Angelus, Regina Caeli, Grace Before/After Meals, Morning Offering, Act of Faith/Hope/Charity, Guardian Angel Prayer, *Veni Creator Spiritus*, *Veni Sancte Spiritus*, *Te Deum*.
- **Confession & Examination of Conscience:** Structured interactive **Examination of Conscience** (private checklist by Ten Commandments / Beatitudes — strictly local-only memory with a one-tap **"Wipe Checklist"** privacy button for peace of mind), multiple **Acts of Contrition** (Traditional, Alternate, Latin *Actus Contritionis*), and step-by-step Confession guide.
- **Eucharistic Devotions & Mass Companion:** Order of Mass Ordinary (public-domain Latin & English structural text + *Gloria*, *Sanctus*, *Agnus Dei*, *Domine, non sum dignus*, *Anima Christi*, Spiritual Communion), **Benediction / Adoration** (*O Salutaris Hostia*, *Tantum Ergo*, Divine Praises, *Adoro Te Devote*, *Ave Verum Corpus*), **Stations of the Cross** (14 stations with Latin/English *Stabat Mater* stanzas & meditations), **Daily Mass Readings** dynamically pulled for today's date from selected public-domain Bible translation (using lectionary reference index!).
- **Litanies:** Litany of Loreto (BVM), Litany of the Sacred Heart, Litany of St. Joseph, Litany of the Most Holy Name of Jesus, Litany of the Saints, Litany for the Dying, Litany of Humility.
- **Traditional Blessings & Rites (`Rituale Romanum` Public-Domain Edition):** Organized reference section for traditional blessings and rites in Ecclesiastical Latin & English (Blessing of Water, Blessing of a Home, Blessing of the Sick, Table Blessings, Prayers for the Dying & Commendation of the Soul, Office/Prayers for the Dead, classic *Rituale Romanum* texts — formatted cleanly with full Psalm verses, Vulgate numbering, rubrics in red, and Douay-Rheims translations).

### 4.6 Full Open-Source Bible Reader
- **Navigation:** Fast Book → Chapter → Verse sheet/drawer (grouped by Pentateuch, Historical, Wisdom, Prophets, Deuterocanonical indicator, Gospels, Acts, Epistles, Apocalypse/Revelation). Natural-language reference jump inside `Cmd+K` (`John 3:16`, `Ps 50`, `Sir 2:1-5`, `1 Cor 13`, `Lk 1:26-38`).
- **Dual-Version Parallel Reader:** Compare any two downloaded versions side-by-side (desktop) or interleaved verse-by-verse (mobile) — especially **Clementine Vulgate + Douay-Rheims** or **Douay-Rheims + WEB Catholic**.
- **Psalm Numbering Bridge:** Automatically maps between **Septuagint/Vulgate numbering** (Ps 9–146 offset, used in Douay-Rheims, Vulgate, and traditional Breviary) and **Hebrew/Masoretic numbering** (used in WEB, BSB, ASV) with a clear indicator and toggle so parallel verses stay aligned!
- **Study & Devotional Tools:**
  - Highlight verses in 4 muted watercolor paper tones (no neon!)
  - Personal verse notes & journal entries
  - Bookmarks & reading history
  - **Cross-References drawer** powered by Scrollmapper's `cross_references` dataset (shows related verses on tap, ranked by votes, previewable inline)
  - Copy verse(s) with clean citation formatting (e.g., *John 1:1–5 (DRC)*)
  - **Reading Plans:** Built-in progress-tracked plans (Gospels in 30 Days, Psalms in 30 Days, 73-Book Canonical Catholic Year, New Testament in 90 Days)
- **Full Offline Pack Manager:** Download, update, verify checksum, or delete individual Bible versions in IndexedDB.

### 4.7 Command Palette, Settings, Privacy & PWA Capabilities
- **Global Search (`Cmd+K` / `/`):** Instant offline fuzzy search across Prayers, Litanies, Rites, Calendar Feasts, Rosary Mysteries, and downloaded Bible verses.
- **PWA Excellence:**
  - Valid `manifest.ts` with `name: "Oremus — Daily Office, Rosary & Sacred Scripture"`, `short_name: "Oremus"`, `display: "standalone"`, maskable icons (192x192, 512x512), iOS `apple-touch-icon`, splash metadata, app **shortcuts** (*Pray Rosary*, *Current Hour*, *Bible*, *Prayers*).
  - Smart non-intrusive **Install Prompt** component: uses `beforeinstallprompt` on Chromium/Android and renders clean illustrated 2-step guidance on iOS Safari (*Share → Add to Home Screen*).
  - Service worker update toast (*"New liturgical update available — Refresh"*) without disrupting active prayer.
  - **Screen Wake Lock API** toggle (*"Keep screen awake while praying"*) with graceful fallback notice if unsupported.
  - **Opt-In Prayer Reminders:** Reminder settings for Angelus (6 AM / 12 PM / 6 PM), Morning/Evening/Night Prayer, and Daily Rosary using Notification API / Web Push scaffolding (clearly documenting iOS 16.4+ Home Screen requirement).
- **Backup, Export & Privacy:**
  - **100% Zero-Login Default:** Works immediately with zero cookies, tracking pixels, or analytics bloat.
  - **Portable Backup:** Export & Import full user state (Rosary logs, intentions, Office checkboxes, bookmarks, notes, highlights, settings, reading plan progress) as validated JSON (`oremus-backup-YYYY-MM-DD.oremus.json`).
  - **Local Privacy Lock** option (simple PIN/blur toggle) for personal intentions and Confession checklists.
- **Accessibility (WCAG 2.2 AA):** Full keyboard navigation, visible focus rings, screen-reader labels, ARIA landmarks, `lang="la"` / `lang="en"`, skip-to-content link, high-contrast toggle, optional `Atkinson Hyperlegible` font preset.

---

## 5. Data Models & Architecture Layout

Organize the repository cleanly like this:
- `src/config/app.ts` — Central Oremus brand config (`Oremus`, `oremus_`, `oremus-db`, `.oremus.json`, theme defaults)
- `src/app/` — App Router routes: `/` (Today), `/rosary`, `/office`, `/office/[date]/[hour]`, `/prayers`, `/prayers/[slug]`, `/rites`, `/rites/[slug]`, `/missal`, `/bible`, `/bible/[version]/[book]/[chapter]`, `/calendar`, `/progress`, `/settings`, `/~offline`
- `src/components/ui/` — Editorial primitive components (PaperCard, RubricText, VerseLine, SegmentedToggle, Sheet, CommandPalette)
- `src/components/rosary/` — BeadRingSVG, PocketMode, MysterySelector, IntentionDrawer
- `src/components/office/` — OfficeRenderer, AntiphonBlock, PsalmBlock, CanticleBlock, HourSelector, PostureCue
- `src/components/bible/` — ParallelReader, VerseActions, CrossRefDrawer, PackManager, PsalmBridgeBadge
- `src/lib/liturgy/` — `romcal` engine wrapper, `LiturgicalCalendarAPI` fallback client, `DivinumOfficium` parser/adapter, Psalm numbering mapper (`vulgateToHebrew`, `hebrewToVulgate`), seasonal Marian antiphon resolver
- `src/lib/bible/` — Pack registry, chunk loader, citation parser (`John 3:16`, `Ps 50:1-5`), MiniSearch indexer
- `src/lib/db/` — Dexie.js schema (`oremus-db`) + versioned migrations + export/import JSON validator + `SyncRepository` interface (Local default + optional Supabase adapter)
- `src/lib/audio/` — Web Audio subtle chime synthesizer + TTS wrapper (`lang`-aware) + Vibration API helper
- `scripts/` — `ingest-divinum-officium.ts`, `ingest-bibles.ts`, `generate-icons.ts`, `validate-packs.ts`
- `public/data/starter/` — Compact verified public-domain starter JSON packs (Rosary, Divine Mercy, core Prayers, Litanies, Angelus, Compline ordinary, sample Psalms & Gospel chapters in DRC + Clementine Vulgate)
- `tests/` — Vitest unit tests + Playwright E2E specs

Define clean, strict TypeScript interfaces first (e.g., `BilingualText { en: string; la: string; laAccented?: string; rubric?: string; citation?: string; }`, `PrayerNode`, `LiturgicalHourDoc`, `RosarySession`, `RosaryLogEntry`, `BiblePackMeta`, `VerseRecord`, `HighlightRecord`, `NoteRecord`, `ReadingPlanProgress`, `AppBackupV1`).

---

## 6. Strict Engineering & Output Quality Rules

1. **No fake stubs masquerading as complete features:** Build real working logic, real state machines, real IndexedDB queries, and authentic **public-domain** Latin & English texts inside the starter seed packs (verify exact wording of Pater Noster, Ave Maria, Gloria Patri, Credo, Salve Regina, Sub Tuum Praesidium, Angelus, Magnificat, Benedictus, Nunc Dimittis, Anima Christi, Regina Caeli, Tantum Ergo, etc. — zero garbled Latin).
2. **Never dump copyrighted text:** Where modern ICEL texts would appear, serve either the verified public-domain traditional/ICET text or an explicit, gracefully styled **BYO Licensed Pack** slot.
3. **Mobile-first ergonomics:** Sticky bottom navigation bar on mobile (Today · Rosary · Office · Bible · More/Library) respecting iOS `env(safe-area-inset-bottom)`, thumb-friendly tap targets (minimum `44×44px`), clean sidebar rail on desktop (`>=1024px`).
4. **Performance budgets:** Target Lighthouse >= 95 across Performance, Accessibility, Best Practices, and SEO. Dynamically import large datasets and non-critical drawers.

---

## 7. Phased Execution Plan & Progress Log

Work through these phases strictly in order. Do not skip ahead or truncate files. Mark each phase `[x]` in `SPEC.md` only after typecheck, lint, `npm run build`, browser verification, and Git commit succeed:

- [x] **Phase 1 — Foundation, Design System & PWA Shell:** Confirm exact folder tree, Node/dependency compatibility, legal/licensing matrix, and scaffold `oremus-pwa` with `src/config/app.ts`, `package.json`, theme tokens (`globals.css`), fonts, flat Oremus SVG/PNG icons, `app/manifest.ts`, Serwist `sw.ts`, `/~offline` route, Dexie.js schema (`oremus-db`), Zustand settings store (`oremus_`), responsive App Shell (Mobile Bottom Bar + Desktop Rail), and live `/settings` + Theme/Language switcher.
- [x] **Phase 2 — Verified Starter Data + Complete Rosary Tracker:** Build the bilingual `en`/`la`/`parallel` engine with stress-accent & rubric toggles, authentic Rosary & Divine Mercy starter JSON packs, interactive SVG bead ring, Scriptural Rosary hook, Pocket Eyes-Free mode, Web Audio chime, Vibration haptics, Wake Lock, intentions, auto-save resume, and history/streaks.
- [x] **Phase 3 — Liturgical Calendar + Complete Liturgy of the Hours (Breviary):** Wire `romcal` + optional `LiturgicalCalendarAPI` fallback, seasonal color theming, Psalter Weeks I–IV, `DivinumOfficium` ingestion script (`scripts/ingest-divinum-officium.ts`), Commons/Propers/Ordo browser, all Hours (Invitatory, Matins/Office of Readings, Lauds, **Terce, Sext, None**, Vespers, Compline with auto-switched Marian antiphons), rubric/posture cues, BYO JSON pack importer, and Hour completion tracking.
- [x] **Phase 4 — Prayers, Commons, Litanies, Rites, Missal Companion & Offline Search:** Build the full searchable Treasury (`/prayers`, `/rites`, `/missal`), private wipeable Examination of Conscience, Eucharistic devotions, Stations of the Cross, *Rituale Romanum* public-domain blessings/rites structure, and global `Cmd+K` MiniSearch command palette.
- [x] **Phase 5 — Full Open-Source Bible Reader & Ingestion Pipeline:** Build `scripts/ingest-bibles.ts` (`scrollmapper` + `bible.helloao.org`), IndexedDB Pack Manager with download/delete/storage meter, Vulgate ↔ Hebrew Psalm numbering bridge, Parallel Reader, cross-references drawer, highlights, notes, bookmarks, reading plans, and deep links from Office & Rosary.
- [x] **Phase 6 — Hardening, Tests, Sync Interface & Deployment:** Add Vitest + Playwright tests, accessibility audit fixes, `.oremus.json` Backup/Restore, optional Supabase `SyncRepository` + SQL migration file (RLS policies), `Dockerfile` + Vercel deployment guide, and clean `README.md`.

**Start now with Phase 1:** write the project files directly on disk inside `oremus-pwa`, run typecheck + lint + `npm run build`, visually verify both mobile and desktop layouts across all three themes in the browser, commit to Git (`Complete Phase 1`), update the checkbox in `SPEC.md`, and report back with results and screenshots before starting Phase 2.
