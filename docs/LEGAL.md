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
| **Traditional Roman Breviary & Missal** | [`DivinumOfficium/divinum-officium`](https://github.com/DivinumOfficium/divinum-officium) (**MIT License**) | Source structure (`web/www/horas/`, `web/www/missa/`) parsed by `scripts/ingest-divinum-officium.ts` into strongly-typed JSON packs for Latin & public-domain English. |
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

1. **No Fabricated or Garbled Latin:** Any Latin or English prayer included in starter packs must match verified public-domain wording verbatim (e.g., *Pater Noster*, *Ave Maria*, *Gloria Patri*, *Salve Regina*, *Sub Tuum Praesidium*, *Angelus*, *Regina Caeli*, *Magnificat*, *Benedictus*, *Nunc Dimittis*).
2. **Visible License Attribution:** Every Settings screen and reading footer displays the active corpus & translation license badge:  
   *Public Domain · Traditional Roman Rite / Douay-Rheims & Clementine Vulgate* (or the active pack's verified source/license).
3. **Standalone Offline Integrity:** No API keys, no hidden network telemetry. The repository is intended to contain no copyrighted data; see §6 for documented provenance notes. Full downloaded corpora remain gitignored and live strictly in local IndexedDB (`oremus-db`).

---

## 5. Starter Pack Audit Notes (Phase 2, verified 21 Dec 2026)

- **`rosary.json` Scripture entries:** 220 entries (20 decade verses + 200 per-bead entries). The 20 decade verses and a subset of per-bead entries carry full text in Douay-Rheims (Challoner, public domain) English with Clementine Vulgate Latin — archaic *thee/thou* register throughout, no modern copyrighted phrasing found on audit. Remaining per-bead entries carry citation + `bibleRef` only, to be resolved dynamically from the user's chosen public-domain Bible pack in Phase 5, rather than bundling unverified verse text.
- **`core-prayers.json` Litany of Loreto:** This is the **current** form, not the pre-2020 list. It includes the later invocations *Mater Ecclesiae*, *Regina familiae*, and the 2020 additions *Mater misericordiae*, *Mater spei*, and *Solacium migrantium*, in their official positions. Individual invocations are short traditional titles; the underlying litany is a 16th-century public-domain devotion.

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

- **R02 — Office Psalter:** The immediate source is the [Divinum Officium Psalterium](https://github.com/DivinumOfficium/divinum-officium/tree/master/web/www/horas/English/Psalterium/Psalmorum), `Psalm1.txt` through `Psalm150.txt`, and the parallel Latin directory. The repository is MIT licensed; preserve its copyright and permission notice when distributing substantial portions. The original ingest did not pin an edition or identify the translator of every English line. Agreement with this repository does not independently establish public-domain status for every underlying translation. Do not describe the Office as a uniform DRC export. Wave 3 matched 2,474 English segments to upstream after normalization, including the divergent Ps 20:2 (“The king rejoices…”). DRC has different titles, splits and wording; earlier substring counts are not counts of mistranscriptions. See [comparison notes](AUDIT_WAVE3.md).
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

## TTS v1.3.0 attribution
Kokoro-82M Apache 2.0 planned CI default; if_sara/im_nicola pending blind approval. Pocket TTS MIT/CC-BY-4.0, giovanni CC0 challenger. Phonon 31M Apache 2.0 English only comparison; larger multilingual non-commercial excluded. eSpeak NG GPL and Piper GPL-3.0-or-later NOT shipped or used for Ecclesiastical Latin. Zero user prayer text leaves device. Final voice + pinned model SHA: pending listening review.
