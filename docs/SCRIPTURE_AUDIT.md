# Scripture Authenticity Audit — 21 Dec 2026 (read-only)

Remote main confirmed `06a526c` before audit. Script: `npm run audit:scripture`
(`scripts/audit-scripture.ts`). No Scripture wording modified.

## Verified clean
- Catalog: **73 books, 1,334 chapters** exactly (Catholic canon; Clementine
  extras Oratio Manassae / 3-4 Esdrae not in canonical count).
- Starter fingerprints authentic Challoner DRC / Clementine Vulgate:
  Ps 22:1 "The Lord ruleth me", Mt 6:33 "kingdom of God, and his justice",
  Lk 1:28 "full of grace" / "Ave gratia plena", Jn 1:1 clean, no brackets.
- Live HelloAO: Gen 3:15 DRC "she shall crush thy head", Vulgate "ipsa
  conteret caput tuum" (authentic Clementine reading, reported not altered);
  1 Jn 5:7 Johannine Comma present in both; Dan 13 Susanna present in DRC.
- WEBC uses **Hebrew** Psalm numbering (Ps 23 = "The LORD is my shepherd");
  DRC Ps 23 = Vulgate ("On the first day of the week") — bridge required and
  present.
- Corruption scan of starter: 0 duplicate consecutive verses, 0 empty,
  0 markers/brackets, 0 double spaces.
- Rosary: all **220 bibleRefs resolve** to catalog books (dotted format).
- No copyrighted translation names in data packs.

## Findings
- **P3** Gen 1:1 absent from starter pack by design (starter = Gospels +
  Psalms, DRC + Vulgate); Genesis loads from HelloAO/downloaded pack.
- **P3** Psalm superscriptions are verse 1 in DRC starter (e.g. Ps 22:1
  includes "A psalm for David"), so Compare against Hebrew-numbered versions
  can drift by the title line — known versification note, not corruption.
- **P2 (unverified here)** Full live-API sweep of every chapter of every
  version, office Psalm 17 heading, and lectionary citation-by-citation
  verification remain manual/next-pass items; audit script covers local
  packs + fingerprints + refs reproducibly.

## Fix plan (awaiting approval)
1. Extend audit script with live HelloAO chapter-count sweep per version.
2. Decide superscription display in Compare (label title line).
3. No wording changes proposed.

## Addendum — live sweep & P2 closure (21 Dec 2026)
Method labels: **[auto]** = `npm run audit:scripture` reproducible locally;
**[live]** = HelloAO API fetch spot-check; **[manual]** = read against
lectionary/pack by eye.
- [live] Dan 3 = 100 vv (Azariah complete), Dan 14 = 42 vv, Est 16 = 24 vv,
  Bar 6 = 72 vv, Mk 16 = 20 vv (16:9-20 present), Jn 8 = 59 vv (7:53-8:11
  present), Rom 8 = 39 vv, DRC Ps 9 = 39 vv (9B vv.22-39, no 101-118 artifact).
- [live] Gen 3:15, 1 Jn 5:7, Dan 13 verified by API fetch, not starter pack.
- **P2** HelloAO `available_translations.json` metadata under-reports books
  (eng_dra/lat_clv "66", eng_webc "64") despite deuterocanon being served;
  licenseNotice null there — LEGAL.md/UI badges remain our source of truth.
- [auto] Psalm 17: no duplicate heading found in office pack (0 mentions of
  "Psalm 17" heading text; earlier QA flag not reproduced).
- [manual] Advent ferias Dec 17-24 citations match Roman Lectionary
  (Gen 49/Ps 72/Mt 1 through 2 Sam 7/Ps 89/Lk 1:67-79); Sunday entries
  correct; Dec 20 feria entry exists but Sunday selection overrides it.
- Superscriptions: authentic DRC/Vulgate numbering retained unchanged.
  Compare drift possible where titles are standalone verses (Vulg Ps
  50/51, 51/52, 53/54, 59/60, 141/142). Plan: quiet one-line versification
  note in Compare mode (UI change, separate commit).
- [auto] Reading plans unit-verified totals 89/150/260/1334 chapters, zero
  skips/dupes by construction (chunked canonical order). Rite Psalms and
  Office canticles present in packs; non-Psalm versification (Joel/Malachi/
  Esther/Daniel/1 Chr) not separately swept — catalog counts follow
  Catholic canon. HelloAO metadata never gates canon/licenses in src/
  (grep: no numberOfBooks/licenseNotice usage).
