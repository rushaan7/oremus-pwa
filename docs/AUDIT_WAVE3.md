# Batch C verification matrix

## v2.4 follow-up scope notes

- **Major Exorcism:** the five supplementary sections append the Maranatha Caput II
  prayers omitted from the twelve-step presentation (prayer after the first collect,
  prayer after the Gospels, prayer after the Cross), the third exorcism formula, and
  the prayer after liberation. They are appended to keep existing section indices and
  cue IDs stable. The Maranatha page still names itself the 1916 typical edition while
  its title carries the Pius XI formula (MDCCCCXVI); neither the 1614 nor 1916 edition
  is independently certified here, and the English of the supplements is an
  app-supplied translation.
- **Confession:** the spoken line now says “some time” instead of reading `(time)` or
  `(tempus)`; the editable interval is described in a section rubric.
- **Litany for the Dying:** the concluding prayer now has male/female variants
  (`servum tuum` / `famulam tuam`); the invocations are unchanged.
- **Office, Divine Office commons, Psalter alignment and PD provenance** were
  completed in the v2.4 Office follow-up: the 29 commons are resolved and wired,
  all 28 hymns are complete, the English Psalms 1–150 are aligned to the bundled
  DRC starter Bible (with DO verse labels, segmentation, and superscriptions
  accounted for; see [psalter audit](OFFICE_PSALTER_AUDIT.md)), and the eight
  bundled collects are labelled seasonal examples rather than daily Propers.
  Divinum Officium (MIT) attribution remains for psalm structure, Clementine
  Vulgate Latin, commons, hymns and canticles.

Compared the post-49 production packs before editorial changes. VERIFIED means the specified comparison only, not ecclesiastical approval or rights clearance.

| Area | Evidence and limits |
|---|---|
| Calendar | VERIFIED 1,096 civil dates against [romcal](https://github.com/romcal/romcal) General Roman dev.148 for principal ID, season, rank, precedence, Sunday, cycles, Psalter week and colors (purple = violet). Six English titles aligned. Holy Thursday day is Lent; Triduum begins in the evening. Ascension and Corpus Christi are Thursdays (+39/+60); local Sunday transfers not modeled. Annunciation 2027 moves to April 5 and Joseph 2028 to March 20. |
| Study | VERIFIED as editorial schedules against the catalogue, not Scrollmapper data. Six thematic links groups: creation/Word, divine love, David and repentance, angelic greetings, poverty and creation. Chapter coverage tests do not certify every verse interpretation. |
| Rosary | VERIFIED 200 citation/reference pairs, 173 citation-only. Of 27 inline pairs, 25 matched starter DRC/Clementine ignoring case, punctuation, accents, ligatures and i/j; [Acts 2:4](https://drbo.org/cgi-bin/d?b=drb&bk=51&ch=2&l=4-#x) and [Rev 12:1](https://drbo.org/cgi-bin/d?b=drb&bk=73&ch=12&l=1-#x) checked with DRBO and HelloAO lat_clv. |
| Seven Sorrows and Rosary | ISSUE corrected: ss-5 now reflects John 19:25–27 in both languages. Reflections are editorial, not translations of an official edition. Divine Mercy Latin and rights still UNVERIFIED: no authenticated bilingual edition established. |
| Confession, Stations | Guide is explanatory; no redistribution basis established for the fuller modern absolution. Stations are audio-backed. Keep brief reflections labelled and use an optional silent closing prayer rather than append a cue. |
| Acts of Faith, Hope and Charity | UNVERIFIED exact editions: all differ from [Compendium Appendix A](https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_en.html). Guardian Angel EN VERIFIED there; Latin adds hodie. Rosary Collect corresponds with upon/both/eundem variants. |
| Meal graces, Morning Offering | UNVERIFIED exact bilingual forms: only a search excerpt for the graces; [EWTN](https://www.ewtn.com/catholicism/devotions/morning-offering-394) differs in the final intentions. |
| Eucharistic | VERIFIED Anima Christi Latin in Compendium; English is different. [CTS](https://www.ctsbooks.org/the-divine-praises/) supports English Divine Praises with minor Joseph wording variant, not Latin. O Salutaris, Tantum Ergo, Ave Verum, Adoro Te and Spiritual Communion exact bilingual editions UNVERIFIED: only secondary full texts reached; [New Advent](https://www.newadvent.org/cathen/01154b.htm) supplies context, not the English translation. Ave Verum shorter ending is not necessarily corrupt. |
| Office | VERIFIED Psalms 1–150 against [DO](https://github.com/DivinumOfficium/divinum-officium/tree/master/web/www/horas) and aligned to the bundled DRC starter Bible (see [psalter audit](OFFICE_PSALTER_AUDIT.md)); all 28 hymns are complete; ordinary and canticles not certified line by line. Collect bodies trace to Tempora Adv1–4-0, Quad1-0, Pasc1-0, Pent04-0 and Nat1-0; conclusion macros omitted. Seasonal examples, not daily Propers (Easter uses Low Sunday, Christmas the Sunday in the octave). |
| Commons | ISSUE: 25 unresolved directives across 14 of 29 entries, e.g. c11 antiphons. Eleven upstream language files returned 403. No verified crosswalk from modern calendar commons to traditional DO selectors. Keep pack.commons unwired; day.commons already informs the invitatory. Full ingestion not rerun because stale inputs would overwrite curated text. |
| Major Exorcism | ISSUE: [Maranatha Caput II](https://www.maranatha.it/MobileEdition/T20-Exorcism/ENTRA.htm) supports the Latin litany, versicles, command, first two exorcisms and intervening prayers. App II/III split the second; third, three preparatory prayers and Oratio post liberationem absent. Additional devotions and [baptism collect](https://latinmassbaptism.com/rite-of-baptism-for-adults/) are not part of that sequence. Different Psalter, Latin-only witness, English and adaptations UNVERIFIED. MDCCCCXVI conflicts with Pius XI (pontificate from 1922); neither 1614 nor 1916 certified. |

## Spoken-text follow-ups

All below refer to public/data/treasury/treasury-pack.json. The v2.4 provenance
pass subsequently resolved these items: see `docs/LEGAL.md` §7 and the pack
`provenance` maps. In particular, Adoro Te English was replaced with J. M.
Neale's 1867 translation, Ave Verum with Wackerbarth's 1842 translation and Veni
Sancte Spiritus with Wackerbarth's 1842 translation; affected TTS clips and
manifests were regenerated and superseded clips removed.

- Review `src/lib/tts/manifest-eucharistic.json` `cue:eucharistic:adoro-te-devote-s0-l4:en:b425a7fff92722f8`: “never to waste” has no direct Latin equivalent. No authoritative English witness found; not a confirmed typo.
- `src/lib/tts/manifest-confession.json` `cue:confession:confession-guide-s1-l0:la:631c71b00ac9ad43` and `cue:confession:confession-guide-s1-l0:en:3e5b798a197ab0f7` contain (tempus)/(time). Editorial prompts, not an official formula. Future female Dying variants worthwhile for servum tuum, with reviewed grammar and new cues.
- `src/lib/tts/manifest-exorcism.json` `cue:exorcism:rite-major-exorcism-s18-l2:la:0f0822e30da1562a`: “daemonia eicient” vs [Mark 16:17](https://bible.helloao.org/api/lat_clv/MRK/16.json) ejicient (literal j→i gives eiicient). Orthographic review only. [Luke 10:18](https://bible.helloao.org/api/lat_clv/LUK/10.json) supports fulgor. Missing ritual passages have no cue IDs; do not treat the selection as the whole rite.
