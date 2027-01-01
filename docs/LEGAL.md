# Oremus — Legal, Licensing & Corpus Compliance Matrix

This document codifies the mandatory source-compliance and anti-hallucination rules from `SPEC.md` (Section 3 & Section 6). Every liturgical text, prayer, canticle, reading, and Bible corpus bundled in or imported into **Oremus** must conform to these rules.

---

## 1. Strictly Prohibited Copyrighted Corpora

Oremus must **NEVER** scrape, hardcode, bundle, or fabricate copyrighted liturgical or biblical texts. Specifically prohibited from bundled source code and starter packs:

| Work / Translation | Rights / Status | Policy in Oremus |
|---|---|---|
| **ICEL English Liturgical Texts** (modern *Liturgy of the Hours*, *Roman Missal* 1973/2011, post-1970 Rites) | Copyrighted (ICEL / USCCB / Bishops' Conferences) | **Prohibited** in bundled packs; users may supply local files via BYO Licensed Pack importer (Phase 3+). |
| **Revised Grail Psalms** / **Abbey Psalms and Canticles** | Copyrighted (Conception Abbey / USCCB) | **Prohibited**. Use Douay-Rheims, WEB Catholic, or Clementine Vulgate psalms. |
| **NABRE** (New American Bible Revised Edition) | Copyrighted (CCD) | **Prohibited**. |
| **RSV-2CE** (Revised Standard Version, Second Catholic Edition) | Copyrighted (Ignatius Press / NCC) | **Prohibited**. |
| **NRSV** / **NRSV-CE** | Copyrighted (NCC) | **Prohibited**. |
| **NIV** (New International Version) | Copyrighted (Biblica) | **Prohibited**. |
| **ESV** / **ESV-CE** | Copyrighted (Crossway) | **Prohibited**. |
| **Nova Vulgata** (1979/1986 Vatican Latin edition) | Copyrighted (Libreria Editrice Vaticana) | **Prohibited**. Use the public-domain **Clementine Vulgate (1592)** / optional Hetzenauer 1914 edition. |

---

## 2. Approved Liturgical & Calendar Engines

| Component | Source / License | Usage in Oremus |
|---|---|---|
| **Primary Calendar Engine** | [`romcal`](https://github.com/romcal/romcal) + `@romcal/calendar.general-roman` (**MIT License**) | Offline in-browser computation of feasts, solemnities, memorials, seasons, liturgical colors, Holy Days, and Psalter Weeks I–IV (Phase 3). |
| **Optional Remote Cross-Check** | `LiturgicalCalendarAPI` (`https://litcal.johnromanodorazio.com/api/v5/calendar`) | Optional REST adapter with Stale-While-Revalidate caching for national/diocesan validation. |
| **Traditional Roman Breviary & Missal** | [`DivinumOfficium/divinum-officium`](https://github.com/DivinumOfficium/divinum-officium) (**MIT License**) | Source structure (`web/www/horas/`, `web/www/missa/`) parsed into JSON packs for Latin and traditional English. The repository's MIT license does not by itself establish rights in the third-party English Psalter, Missal or hymn translations it credits by permission; see §7. |
| **Post-Vatican II Calendar + Public-Domain Mode** | `romcal` + Public-Domain Texts | Pairs `romcal` dates/ranks/Psalter weeks with **Douay-Rheims**, **WEB Catholic**, **Clementine Vulgate**, public-domain **ICET (1975) / ELLC (1988)** ordinary texts (*Nunc Dimittis*, *Sanctus/Benedictus*, *Sursum Corda*), and public-domain hymns/collects. |
| **Bring-Your-Own (BYO) Licensed Pack** | User-owned local JSON pack | Client-side Zod-validated importer storing user-supplied licensed packs strictly in local IndexedDB (`oremus-db`) without redistribution. |

---

## 3. Approved Open-Source / Public-Domain Bible Catalog

Ingestion tooling (`scripts/ingest-bibles.ts`, Phase 5) pulls exclusively from open, verifiable sources:
- **`scrollmapper/bible_databases`** (MIT repo/tooling, including `cross_references` and `bible_databases_deuterocanonical`)
- **`bible.helloao.org`** (AO Lab Free Use Bible API — zero API keys, permanent offline caching permitted; each translation filtered strictly by its per-translation license metadata)
- **`wldeh/bible-api`** (optional CDN JSON fallback; never bulk-hammer rate-limited APIs like `bible-api.com`)

| Code | Translation | Language | Canon | License / Status | Required UI Note |
|---|---|---|---|---|---|
| `DRC` | **Douay-Rheims Bible, Challoner Revision** | English | 73-book Catholic | Public Domain | Recommended default paired with Ecclesiastical Latin. |
| `VulgClementine` | **Clementine Vulgate (1592)** *(optional Hetzenauer 1914)* | Ecclesiastical Latin | 73-book Catholic | Public Domain | Traditional Latin text; Vulgate Psalm numbering. |
| `CPDV` | **Catholic Public Domain Version** | Modern English (from Vulgate) | 73-book Catholic | Public Domain | **Required neutral scholarly note:** lacks formal ecclesiastical imprimatur per Canon 825. |
| `WEBC` | **World English Bible — Catholic Edition** | Modern English | 73-book Catholic | Public Domain | **Required note:** standard `WEB` is 66 books; `WEBC` includes Deuterocanonical books. |
| `BSB` | **Berean Standard Bible** | Modern English | 66-book | Public Domain (CC0) | 66-book Protestant canon. |
| `ASV` | **American Standard Version (1901)** | Formal English | 66-book | Public Domain | 66-book canon. |
| `KJVA` | **King James Version + Apocrypha** | Classic English | 66 + Apocrypha | Public Domain | 66 books + Apocrypha section. |
| `YLT` | **Young's Literal Translation** | Literal English | 66-book | Public Domain | 66-book canon. |
| `OEB` | **Open English Bible** | Contemporary English | 66-book | Public Domain (CC0) | 66-book canon. |

---

## 4. Verification & Transparency Requirements

1. **No Fabricated or Garbled Latin:** Where an exact public-domain edition or translation is claimed, the Latin or English prayer included in starter packs must match the cited witness verbatim (e.g., *Pater Noster*, *Ave Maria*, *Gloria Patri*, *Salve Regina*, *Sub Tuum Praesidium*, *Angelus*, *Regina Caeli*, *Magnificat*, *Benedictus*, *Nunc Dimittis*). Prayers whose exact edition is not established must carry a cautious provenance status (see §7) rather than an unqualified public-domain claim.
2. **Visible License Attribution:** Every Settings screen and reading footer displays the active corpus & translation license badge:  
   *Public Domain · Traditional Roman Rite / Douay-Rheims & Clementine Vulgate* (or the active pack's verified source/license).
3. **Standalone Offline Integrity:** No API keys, no hidden network telemetry. The repository is intended to contain no knowingly bundled modern copyrighted texts; see §6–§7 for documented provenance notes and unresolved rights questions. Full downloaded corpora remain gitignored and live strictly in local IndexedDB (`oremus-db`).

---

## 5. Starter Pack Audit Notes (Phase 2, verified 21 Dec 2026)

- **`rosary.json` Scripture entries:** 220 entries (20 decade verses + 200 per-bead entries). The 20 decade verses and a subset of per-bead entries carry full text in Douay-Rheims (Challoner, public domain) English with Clementine Vulgate Latin — archaic *thee/thou* register throughout, no modern copyrighted phrasing found on audit. Remaining per-bead entries carry citation + `bibleRef` only, to be resolved dynamically from the user's chosen public-domain Bible pack in Phase 5, rather than bundling unverified verse text.
- **`core-prayers.json` Litany of Loreto:** This is the **current** form, not the pre-2020 list. It includes the later invocations *Mater Ecclesiae*, *Regina familiae*, and the 2020 additions *Mater misericordiae*, *Mater spei*, and *Solacium migrantium*, in their official positions. Individual invocations are short traditional titles; the underlying litany is a 16th-century devotion. The exact English wording and the 2020 additions are not independently rights-cleared (see §7).

## Bible Translations (Phase 5/6)

| Code | Translation | Canon | License | Source |
|---|---|---|---|---|
| DRC | Douay-Rheims (Challoner) | 73-book Catholic | Public Domain | bible.helloao.org `eng_dra` (eBible) |
| VulgClementine | Clementine Vulgate (1592) | 73-book Catholic | Public Domain | bible.helloao.org `lat_clv` |
| WEBC | World English Bible (Catholic) | 73-book Catholic | Public Domain | bible.helloao.org `eng_webc` |
| WEB | World English Bible | 66-book | Public Domain | bible.helloao.org `eng_web` |
| KJVA | King James with Apocrypha | 66 + Apocrypha | Public Domain | bible.helloao.org `eng_kjv` |
| ASV | American Standard Version (1901) | 66-book | Public Domain | bible.helloao.org `eng_asv` |
| BSB | Berean Standard Bible | 66-book | Public Domain (CC0) | bible.helloao.org `BSB` |
| CPDV | Catholic Public Domain Version | 73-book Catholic | Public Domain | scrollmapper/bible_databases (import-only; see Canon 825 note in app) |
| YLT | Young's Literal Translation | 66-book | Public Domain | scrollmapper/bible_databases (import-only) |
| OEB | Open English Bible | 66 + Apocrypha | CC0 | scrollmapper/bible_databases (import-only) |

With the exception of the documented provenance notes in §6, no copyrighted
translations (NABRE, RSV-2CE, NRSV, NIV, ESV, Nova Vulgata) are bundled,
fetched or offered. Starter subset (Gospels + Psalms, DRC & Vulgate) ships
offline; full packs download book-by-book into IndexedDB.

## 6. Audit Status — Wave 1 and Wave 2

Wave 1 addressed zero-MP3 items from the read-only v2.2.0 audit: Order of Mass
Consecration text/rubrics, Office macro/corruption/collect/Psalter-week/Matins issues,
Easter 2026–2028 season classification, Bible starter DRC typos and verse-segmentation
parity, Bible catalog ordering/naming, Rosary Luke 23:46, missal lectionary psalm
numbering and placeholder labels, the stale `scripts/data/traditional-treasury.json`
warning and Sacred Heart Latin repair, and overbroad public-domain UI/source claims.

Wave 2 completed the text, lectionary and compliance corrections:

- **R01 — Nicene Creed:** the treasury English Nicene Creed now uses the traditional
  public-domain English form shared with the Order of Mass (no ICEL 2011 text). The
  Latin remains the Clementine/traditional form.
- **R03 — Acts of Contrition:** the alternate modern English Act of Contrition was
  removed, leaving the traditional form only.
- **R04 — Divine Mercy:** the closing acclamation keeps the standard
  `O Sanguis et Aqua, qui ex Corde Iesu...` text; `divine-mercy.json` labels its
  provenance as the modern 1930s chaplet rather than claiming pre-1929 public domain.
- **Other text corrections:** Fatima Latin `conduc in caelum`, Veni Sancte Spiritus
  restored `Consolator optime`, Exorcism corrections (Preparatory Prayer,
  Rituale Romanum Oratio III, Step 9 response, spoken rubrics, optional psalm wording,
  compared with Maranatha’s transcription, whose edition is uncertain), St Joseph 2021 invocations, restored
  Litany of the Saints, Sacred Heart / Holy Name / Dying / Humility / Loreto litanies,
  Table Blessings ordinary verses and ingestion cleanup, Blessing of the Sick and
  Water order, and the Loreto conclusion.

**Still under review (do not claim these are cleared):**

- **R02 — Office Psalter:** English Psalms 1–150 are aligned to the bundled public-domain Douay-Rheims starter Bible (`public/data/bible/starter.json`), accounting for DO verse labels, segmentation, and omitted DRC superscriptions (see [psalter audit](OFFICE_PSALTER_AUDIT.md)). Confirmed DRBO extraction typos in the starter are corrected before alignment (see [corrections](OFFICE_PSALTER_DRBO_CORRECTIONS.md)). The [Divinum Officium Psalterium](https://github.com/DivinumOfficium/divinum-officium/tree/master/web/www/horas/English/Psalterium/Psalmorum) remains the source of psalm structure, DO chant markers on unchanged lines, Clementine Vulgate Latin, commons, hymns, and canticles; its MIT attribution and copyright notice are preserved. Do not describe the Latin or canticles as Douay-Rheims. See [comparison notes](AUDIT_WAVE3.md).
- **Audio status:** Wave 2 re-synthesized the 217 changed/new cues across
  `rosary-core`, `prayers-essential`, `litanies`, `rites`, and `exorcism` with the
  pinned Kokoro-82M pipeline, regenerated all nine TTS manifests, and removed 169
  superseded MP3s that were no longer referenced by any manifest.

`scripts/data/traditional-treasury.json` is marked stale in its `_warning` field and in
`scripts/data/README.md`; a fresh ingest must not overwrite the 52-item runtime pack
without reconciliation.

- **v2.4 editorial note:** the Major Exorcism keeps its twelve-step core and appends
  five supplementary sections (the third exorcism formula, the prayer after liberation
  and three intervening prayers) from the Maranatha Rituale Romanum transcription.
  The transcription is labelled as the 1916 typical edition but carries the Pius XI
  header; neither edition is fully certified. The Latin and English remain traditional
  and app-supplied translations are identified where the source is Latin only. The
  Confession guide's spoken line now uses natural prose instead of a parenthetical
  placeholder; the Litany for the Dying has male/female concluding variants. The
  Office Psalter, commons, hymns and collects remain under the provenance notes below.
  See [comparison notes](AUDIT_WAVE3.md).

## 7. Core and Eucharistic Prayer Provenance; Divinum Officium Licensing (v2.4 audit)

This section records the evidence behind the provenance labels in
`public/data/starter/core-prayers.json`, `public/data/treasury/treasury-pack.json`,
and `scripts/data/traditional-treasury.json`. Status terms are scoped to the
comparisons recorded here; they are not ecclesiastical approval or legal clearance.

- **VERIFIED (scoped):** matches the cited witness in the stated comparison only.
- **PARTIAL:** one language or one witness checked; exact bilingual edition unresolved.
- **UNVERIFIED:** no authoritative witness reached, or the pack text differs from the witnesses checked.
- **NOT EDITION-VERIFIED:** traditional form is present, but no exact edition or translation witness is recorded in this audit.

### Divinum Officium repository licensing and source headers

- **`LICENSE` (repository root):** MIT License, `Copyright (c) 2026 Divinum Officium`,
  with the standard permission notice. `README.md` describes the repository as
  "Data files and source code for the Divinum Officium project" and reproduces the
  MIT permission text. This licenses the repository's code and data packaging; it is
  not a warranty that every underlying third-party translation is public domain.
- **`web/www/horas/Help/credits.html` disclaimer:** "The code and data are freely
  available to anyone at the Divinum Officium GitHub repository, and licensed under
  the MIT License. All liturgical texts within this site are, to the best of our
  knowledge, from the public domain. No special permission is needed to utilize any
  of our content." This is DO's good-faith statement, not a rights-clearance record.
- **Same credits file, specific sources and permissions:** the Latin original was the
  Microsoft-sponsored scanning of the Ratisbon 1888 *Breviarium Romanum* by the
  University of St Michael's College, Toronto, which "allows personal, educational
  and fair non-commercial use"; Laszlo Kiss and the project adapted later editions
  (Pustet 1943, Benziger 1945, Burns Oates & Washbourne 1946, La Presse 1943,
  Desclée/Mame 1962). The Vulgate is from sacredbible.org ("available in the public
  domain"), with accented text supplied by Frère Romain-Marie. For English:
  "Laszlo adapted some offices and the Latin and English psalter from David
  Siefker's reproduction of the Stanbrook Abbey Day-Hours, with his permission."
  Biblical passages use Douai-Reims (Gutenberg etext 8300). The credits also say:
  "Unfortunately, Laszlo left behind no documentation of his sources of the Sancta
  Missa English translation. We regret any inconvenience this may cause." English
  hymns were adapted "with the permission of Jeffrey Tucker" from Musica Sacra and
  Dom Matthew Britt, *Hymns of the Breviary and Missal*. Other English breviary
  material is from John, Marquess of Bute's 1908 translation via the University of
  St. Michael's College, Toronto "with the same permission as for the Latin version",
  with the warning that "the same collection also has a set of the same books
  without the quoted permission and apparently copyrighted."
- **`web/www/missa/source.txt`:** "Laszlo used as source the 1920 missal from
  sanctamissa.org"; "The English translation is taken from Tridentine Latin Rite
  Missal Project site with the permission of the owner"; propers are from Father
  Brian T. Austin, FSSP's collection, whose owner "declared it as free project";
  "An additional English source is The Catholic Missal (New York: P.J. Kenedy &
  Sons, 1943)."
- **`web/www/missa/sourceC.html`:** "Sources (N.B. The Latin and English are not
  translations of each other)"; lists the 1920 and 1962 Latin Missals and the 1962
  English from Tridentine Latin Rite Missal Project.
- **Actual data-file headers:** English `web/www/horas/English/Psalterium/Psalmorum/Psalm1.txt`,
  `Psalm22.txt`, and `Psalm50.txt` begin directly with verse lines (for example
  `1:1 Blessed is the man...`), and the `web/www/horas/English/Psalterium/`
  directory contains Benedictions, Comment, Doxologies, Invitatorium, Mariaant,
  Psalmi, Psalmorum, Revtrans, Special, and tts.txt with no README, license,
  translator, or edition header in those files. English
  `web/www/missa/English/Ordo/Ordo.txt` begins directly with `&Vidiaquam` and
  section markers/rubrics; `web/www/missa/English/Ordo/Prayers.txt` begins directly
  with `[Pater noster]`. Neither has a per-file translator, edition, or copyright
  header. The DO repository's rights evidence is therefore the credit/source pages
  above, not per-file metadata.
- **Oremus implication:** the Office Psalter's English verses (Psalms 1–150) are
  separately aligned to the bundled DRC starter Bible (R02), so those verses are
  DRC. DO-derived psalm structure, canticles, commons, hymns, collects and the
  Order of Mass English retain DO provenance, including the permission-based
  English Psalter/Missal/hymn credits above. The MIT license does not by itself
  clear those translations.
- **Pack-label caveat:** `core-prayers.json` already uses the cautious
  `Varies by item · Traditional Roman devotional forms; English/Latin provenance
  under audit (see docs/LEGAL.md)` label. `treasury-pack.json` has a pack-level
  `MIT (DivinumOfficium data) · Traditional texts; per-corpus provenance notes in
  docs/LEGAL.md` label, but its Core items are copied from `core-prayers.json` and
  its other Essential/Eucharistic items from the supplied
  `scripts/data/traditional-treasury.json`, which carries no per-item source or
  edition metadata; they were not parsed from DO data files. The `order-of-mass`
  description ("Public-domain traditional Order of Mass Ordinary parsed from
  Divinum Officium missa/Ordo") is broader than the evidence above. Pack-level
  labels must not be read as item-by-item rights clearance.

### Per-prayer status

| Prayer (pack) | Status | Evidence and limit | Rights question |
|---|---|---|---|
| Sign of the Cross (Core) | NOT EDITION-VERIFIED | Traditional trinitarian formula; no exact edition or translation witness compared in this audit. | Ancient formula; English edition not established. |
| Apostles' Creed (Core) | NOT EDITION-VERIFIED | Traditional English/Latin form; DO `missa/English/Ordo/Prayers.txt` `[Credo]` has minor wording/punctuation variants ("arose again"), so exact match is not established. | Traditional creed; English edition not established. |
| Our Father (Core) | NOT EDITION-VERIFIED | Traditional English/Latin form; no exact edition witness compared (DO `Prayers.txt` `[Pater noster]` has punctuation/line variants). | Ancient prayer; edition not established. |
| Hail Mary (Core) | NOT EDITION-VERIFIED | Traditional form; DO `Ordo.txt`/`Prayers.txt` uses "amongst women" and different punctuation/capitalization. | Ancient prayer; edition not established. |
| Glory Be (Core) | NOT EDITION-VERIFIED | Traditional doxology; no exact edition witness compared. | Ancient formula; edition not established. |
| O My Jesus / Fatima prayer (Core) | UNVERIFIED | Wave 2 corrected Latin `conduc in caelum`; no authenticated bilingual edition located; 1917 devotional text. | 20th-century devotional wording and translation rights unresolved. |
| Hail, Holy Queen (Core) | NOT EDITION-VERIFIED | Traditional Salve Regina; DO `Ordo.txt` English differs in capitalization/punctuation ("Mother of Mercy", "Advocate", "towards"). | Traditional prayer; translation edition not established. |
| Concluding Rosary Collect (Core) | UNVERIFIED | Wave 3: corresponds to witnesses with "upon/both/eundem" variants; no exact edition fixed. | Traditional Latin collect; English edition/rights unresolved. |
| Sub Tuum Praesidium (Core) | NOT EDITION-VERIFIED | Ancient prayer; traditional English/Latin; no exact edition witness compared. | Ancient formula; edition not established. |
| Prayer to St Michael (Core) | NOT EDITION-VERIFIED | Traditional Leonine prayer; DO `Ordo.txt` reads "Holy Michael Archangel, defend us in the day of battle..." while the pack reads "St. Michael ... defend us in battle". | Traditional prayer; translation edition not established. |
| Eternal Father (Core) | UNVERIFIED | Divine Mercy chaplet (1930s, St Faustina); Wave 3/R04 found no authenticated bilingual edition; modern provenance labelled in `divine-mercy.json`. | 1930s composition/translations not established public domain. |
| For the Sake of His Sorrowful Passion (Core) | UNVERIFIED | Same Divine Mercy chaplet; no authenticated bilingual edition. | Same. |
| Holy God / Trisagion (Core) | UNVERIFIED | Same Divine Mercy chaplet addendum; no authenticated bilingual edition. | Same. |
| Concluding Prayer (Core) | UNVERIFIED | Same Divine Mercy chaplet; Latin `O Sanguis et Aqua... manasti` retained; no authenticated bilingual edition. | Same. |
| Act of Contrition (Core) | NOT EDITION-VERIFIED | Traditional form only after Wave 2 R03 removed the alternate modern English; exact edition/witness not re-verified. | Traditional formula; translation edition not established. |
| Seven Sorrows Versicle (Core) | UNVERIFIED | Traditional versicle; no exact witness in audit; Seven Sorrows reflections are editorial. | Edition/translation not established. |
| Seven Sorrows Collect (Core) | UNVERIFIED | Traditional Latin collect; English translation witness not established. | Edition/translation not established. |
| Angelus (Essential) | NOT EDITION-VERIFIED | Traditional form; no exact edition witness compared. | Translation edition not established. |
| Regina Caeli (Essential) | NOT EDITION-VERIFIED | Traditional form; no exact edition witness compared. | Translation edition not established. |
| Morning Offering (Essential) | UNVERIFIED | Wave 3: EWTN text differs in final intentions; no exact bilingual edition established. | Modern devotional wording/translation rights unresolved. |
| Act of Faith (Essential) | UNVERIFIED | Wave 3: differs from Compendium Appendix A; exact edition unresolved. | Modern devotional wording/translation unresolved. |
| Act of Hope (Essential) | UNVERIFIED | Wave 3: differs from Compendium Appendix A; exact edition unresolved. | Same. |
| Act of Charity (Essential) | UNVERIFIED | Wave 3: differs from Compendium Appendix A; exact edition unresolved. | Same. |
| Guardian Angel (Essential) | PARTIAL | Wave 3: English matches Compendium Appendix A; Latin adds `hodie`, so bilingual exact edition unresolved. | Traditional prayer; Latin variant/English edition not certified. |
| Grace Before Meals (Essential) | UNVERIFIED | Wave 3: only a search excerpt for the graces reached; exact bilingual form not established. | Traditional table prayer; translation edition unresolved. |
| Grace After Meals (Essential) | UNVERIFIED | Same; search excerpt only. | Same. |
| Veni Creator Spiritus (Essential) | UNVERIFIED | Traditional hymn; DO `credits.html` says English hymns were adapted from Musica Sacra / Dom Matthew Britt with permission of Jeffrey Tucker; exact edition not established. | DO hymn translation credit is permission-based; MIT does not establish public-domain rights. |
| Veni Sancte Spiritus (Essential) | UNVERIFIED | Wave 2 restored `Consolator optime`; exact English edition not established; DO hymn translation credit is permission-based. | Same. |
| Nicene Creed (Essential) | PARTIAL | Wave 2 R01 replaced the 2011 ICEL text with the older traditional English form shared with the Order of Mass; exact source edition/rights of that form not documented (DO Missal English was used with permission). | Traditional form used; exact edition not certified. |
| Litany of Loreto (Core litany) | PARTIAL | Current invocation list including 2020 additions matches the Vatican 2020 ordering/additions; underlying litany is a 16th-century devotion; exact English wording/edition not independently verified. | English wording and 2020 additions not rights-cleared. |
| O Salutaris Hostia (Eucharistic) | UNVERIFIED | Wave 3: only secondary full texts reached; no exact bilingual edition. | Edition/translation unresolved. |
| Tantum Ergo (Eucharistic) | UNVERIFIED | Wave 3: only secondary full texts reached; no exact bilingual edition. | Edition/translation unresolved. |
| Divine Praises (Eucharistic) | PARTIAL | Wave 3: CTS supports English with a minor Joseph wording variant; Latin not verified. | English witness only; exact edition/rights unresolved. |
| Anima Christi (Eucharistic) | PARTIAL | Wave 3: Latin VERIFIED in Compendium Appendix A; English differs, so bilingual exact edition unresolved. | Latin witness verified only; English edition unresolved. |
| Adoro Te Devote (Eucharistic) | UNVERIFIED | Wave 3: only secondary texts reached; English is loose/poetic ("never to waste" has no direct Latin equivalent; not a confirmed typo). | Edition/translation unresolved. |
| Ave Verum Corpus (Eucharistic) | UNVERIFIED | Wave 3: only secondary text reached; shorter ending is not necessarily corrupt. | Edition/translation unresolved. |
| Act of Spiritual Communion (Eucharistic) | UNVERIFIED | Wave 3: only secondary text reached; attribution to St Alphonsus Liguori is not an edition clearance. | Edition/translation unresolved. |

### Unresolved rights questions

- Whether Divinum Officium's permission-based English Psalter, Missal, and hymn
  credits permit redistribution of those translations under the repository's MIT
  license alone; canonical Psalter verses are now DRC (R02), but DO canticles,
  commons, hymns, collects and the Order of Mass English still need either
  documented permission scope or replacement/verification against public-domain
  editions.
- Whether DO's "to the best of our knowledge" public-domain statement is sufficient
  for liturgical texts without independent witnesses; no external rights clearance
  has been obtained.
- Exact editions, translations, and rights for the Divine Mercy chaplet (1930s),
  Fatima prayer (1917), Morning Offering, Acts of Faith/Hope/Charity, meal graces,
  Rosary Collect, Seven Sorrows versicle/collect, Litany of Loreto English/2020
  additions, and the Eucharistic hymns/Spiritual Communion.
- No runtime data or pack labels are changed by this audit; `order-of-mass` and
  pack-level `sourceLicense` wording remain to be reconciled with these caveats in
  a data pass.

## TTS v1.3.0 attribution
Kokoro-82M Apache 2.0 planned CI default; if_sara/im_nicola pending blind approval. Pocket TTS MIT/CC-BY-4.0, giovanni CC0 challenger. Phonon 31M Apache 2.0 English only comparison; larger multilingual non-commercial excluded. eSpeak NG GPL and Piper GPL-3.0-or-later NOT shipped or used for Ecclesiastical Latin. Zero user prayer text leaves device. Final voice + pinned model SHA: pending listening review.
