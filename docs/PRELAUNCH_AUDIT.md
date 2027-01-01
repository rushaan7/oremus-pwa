# Pre-release audit status (Wave 4 follow-up)

This note records checks made on the v2.4 branch without modifying audio or TTS manifests.

## PR #51 audio delta (read-only, byte-level MPEG frame parse)

The 25 clips added by PR #51 and 2 superseded clips removed account for the
`+5.99 MiB` change (74.07 → 80.05 MiB, 2,246 → 2,269 files). The added clips are
MPEG-2 Layer III, 48 kbps CBR, 24 kHz, mono, no ID3 tags and no VBR header —
the same profile as a sampled set of 25 older clips. Added audio totals
6,373,440 bytes / 1,062.24 seconds (mean 254,938 B / 42.49 s) against sampled
older clips at 888,768 B / 148.128 s (mean 35,551 B / 5.925 s). Bytes and
duration both scale 7.17× because the added Exorcism paragraphs are long;
they are not higher-bitrate or stereo files. Every added clip's manifest
`bytes`/`duration_s`/`frames` matched its file exactly. No MP3 was changed
in this pass.

## Remaining lead-up work (not completed here)

- Daily Missal references remain algorithmic proper labels with a limited
  bundled index; a complete traditional 1962 day-by-day reading table has not
  been imported. See `src/lib/treasury/readings.ts`.
- Office `commons` are resolved and wired; hymns and collects are validated.
  The English Psalter (Psalms 1–150) is aligned to the bundled DRC starter
  Bible with DO labels and superscriptions accounted for (R02; see
  `docs/OFFICE_PSALTER_AUDIT.md`). The Divinum Officium attribution and
  Clementine Vulgate Latin remain; the 8 collects are seasonal examples, not
  daily Propers.
- Core and Eucharistic prayer exact bilingual public-domain editions remain
  partly unverified. Divinum Officium's MIT repository license does not itself
  establish rights in the third-party English Psalter, Missal or hymn translations
  it credits by permission, and DO says it has no documentation for the Sancta
  Missa English sources. See the per-prayer table below, `docs/LEGAL.md` §7, and
  `docs/AUDIT_WAVE3.md`. Do not claim complete verbatim certification or rights
  clearance.
- `RouteAudioGuard` now also clears on `pageshow` (bfcache restore), and
  non-persistent `ListenBar` sessions call `onDismiss` on unmount. Outside-tap
  collapse waits for a completed pointerup within 10 px so touch scrolling
  does not dismiss the dock; modal dialogs and `JumpToCurrent` are ignored.
  Escape collapses the dock when no modal dialog is open and restores focus to
  the expand control. Cache presence is invalidated on forced status reads.
  These are non-audio UI fixes.

## Core and Eucharistic prayer provenance (v2.4)

Evidence check of Divinum Officium licensing and actual source headers:

- DO `LICENSE` is MIT (`Copyright (c) 2026 Divinum Officium`), and
  `web/www/horas/Help/credits.html` says liturgical texts are public domain "to the
  best of our knowledge". The same credits page records permission-based sources:
  the English Psalter adapted from David Siefker's reproduction of the Stanbrook
  Abbey Day-Hours "with his permission"; English hymns from Musica Sacra / Dom
  Matthew Britt "with the permission of Jeffrey Tucker"; other English breviary
  material from Bute 1908 with a permission note that another scan appears
  copyrighted. It also states: "Unfortunately, Laszlo left behind no documentation
  of his sources of the Sancta Missa English translation."
- `web/www/missa/source.txt` says the English translation is from the Tridentine
  Latin Rite Missal Project "with the permission of the owner", with propers from
  Fr Brian T. Austin's collection ("declared it as free project") and an additional
  source, *The Catholic Missal* (Kenedy, 1943). `sourceC.html` notes the Latin and
  English are not translations of each other.
- Actual English Psalter files (`Psalm1.txt`, `Psalm22.txt`, `Psalm50.txt`) begin
  directly with verse lines, and the Psalterium directory has no README/license/
  translator header; English `missa/Ordo/Ordo.txt` begins with `&Vidiaquam` and
  `Ordo/Prayers.txt` begins with `[Pater noster]`, with no per-file source or
  copyright header.

Consequence: MIT covers the DO repository; it does not establish public-domain
rights for its permission-based English translations. The bundled Office Psalms
1–150 are separately aligned to the DRC starter Bible (R02), but DO canticles,
commons, hymns, collects and the Order of Mass English retain these caveats.
`treasury-pack.json`'s pack-level `MIT (DivinumOfficium data)` label is not
per-item clearance: Core/Eucharistic items come from `core-prayers.json` and the
supplied `scripts/data/traditional-treasury.json` without per-item source/edition
metadata. Full paths, quotes and unresolved rights questions are in
`docs/LEGAL.md` §7.

| Prayer | Status | Key limit |
|---|---|---|
| Sign of the Cross | NOT EDITION-VERIFIED | Traditional formula; no exact edition witness compared. |
| Apostles' Creed | NOT EDITION-VERIFIED | Traditional form differs in minor wording/punctuation from DO `Prayers.txt`. |
| Our Father | NOT EDITION-VERIFIED | Traditional form; no exact edition witness compared. |
| Hail Mary | NOT EDITION-VERIFIED | Traditional form; DO uses "amongst women" and different punctuation. |
| Glory Be | NOT EDITION-VERIFIED | Traditional doxology; no exact edition witness compared. |
| O My Jesus (Fatima) | UNVERIFIED | 1917 devotional; no authenticated bilingual edition; rights unresolved. |
| Hail, Holy Queen | NOT EDITION-VERIFIED | Traditional Salve Regina differs from DO `Ordo.txt` wording/punctuation. |
| Concluding Rosary Collect | UNVERIFIED | Wave 3: corresponds with "upon/both/eundem" variants; no exact edition fixed. |
| Sub Tuum Praesidium | NOT EDITION-VERIFIED | Ancient prayer; traditional form; no exact edition witness compared. |
| Prayer to St Michael | NOT EDITION-VERIFIED | Pack wording differs from DO `Ordo.txt` ("Holy Michael ... day of battle"). |
| Eternal Father | UNVERIFIED | 1930s Divine Mercy chaplet; no authenticated bilingual edition; rights unresolved. |
| For the Sake of His Sorrowful Passion | UNVERIFIED | Same Divine Mercy chaplet; no authenticated bilingual edition. |
| Holy God (Trisagion) | UNVERIFIED | Same Divine Mercy chaplet addendum; no authenticated bilingual edition. |
| Concluding Prayer | UNVERIFIED | Same Divine Mercy chaplet; Latin `manasti` retained; rights unresolved. |
| Act of Contrition | NOT EDITION-VERIFIED | Traditional form only after R03; exact edition/witness not re-verified. |
| Seven Sorrows Versicle | UNVERIFIED | Traditional versicle; no exact witness; reflections are editorial. |
| Seven Sorrows Collect | UNVERIFIED | Traditional Latin collect; English witness not established. |
| Angelus | NOT EDITION-VERIFIED | Traditional form; no exact edition witness compared. |
| Regina Caeli | NOT EDITION-VERIFIED | Traditional form; no exact edition witness compared. |
| Morning Offering | UNVERIFIED | Wave 3: EWTN differs in final intentions; exact bilingual edition unresolved. |
| Act of Faith | UNVERIFIED | Wave 3: differs from Compendium Appendix A. |
| Act of Hope | UNVERIFIED | Wave 3: differs from Compendium Appendix A. |
| Act of Charity | UNVERIFIED | Wave 3: differs from Compendium Appendix A. |
| Guardian Angel | PARTIAL | Wave 3: English matches Compendium Appendix A; Latin adds `hodie`. |
| Grace Before Meals | UNVERIFIED | Wave 3: only search excerpt reached; exact bilingual form unresolved. |
| Grace After Meals | UNVERIFIED | Wave 3: only search excerpt reached; exact bilingual form unresolved. |
| Veni Creator Spiritus | UNVERIFIED | Traditional hymn; DO credits English hymn adaptation by permission; exact edition unresolved. |
| Veni Sancte Spiritus | UNVERIFIED | Wave 2 restored `Consolator optime`; DO hymn permission credit; exact edition unresolved. |
| Nicene Creed | PARTIAL | R01 replaced ICEL 2011 with older traditional form; exact source edition/rights not documented. |
| Litany of Loreto | PARTIAL | Invocation list incl. 2020 additions matches Vatican ordering; underlying devotion traditional; English wording/rights not verified. |
| O Salutaris Hostia | UNVERIFIED | Wave 3: only secondary full texts reached; no exact bilingual edition. |
| Tantum Ergo | UNVERIFIED | Wave 3: only secondary full texts reached; no exact bilingual edition. |
| Divine Praises | PARTIAL | Wave 3: CTS supports English with minor Joseph variant; Latin not verified. |
| Anima Christi | PARTIAL | Wave 3: Latin VERIFIED in Compendium Appendix A; English differs. |
| Adoro Te Devote | UNVERIFIED | Wave 3: secondary text only; English loose/poetic ("never to waste"). |
| Ave Verum Corpus | UNVERIFIED | Wave 3: secondary text only; shorter ending not necessarily corrupt. |
| Act of Spiritual Communion | UNVERIFIED | Wave 3: secondary text only; attribution to St Alphonsus not edition clearance. |

Statuses are scoped comparisons only, not ecclesiastical approval or rights
clearance. Remaining rights questions: permission scope for DO English
Psalter/Missal/hymn translations; adequacy of DO's good-faith public-domain
statement; exact editions/rights for Divine Mercy, Fatima, Morning Offering, Acts,
meal graces, Rosary Collect, Seven Sorrows, Loreto English/2020 additions, and the
Eucharistic hymns/Spiritual Communion. Pack-level labels and the `order-of-mass`
description remain to be reconciled with these caveats in a future data pass.

## Release status

`main` is still at `47808a3`; PR #51 (`7e61739`) remains open. This work is
stacked on that branch and has not been merged or tagged. Full pre-release
completion still requires an approved Office commons mapping, the daily
lectionary data import, and verified public-domain editions for the listed
core/Eucharistic prayers; none of the Core/Eucharistic prayers is certified
verbatim or rights-cleared by this audit.
