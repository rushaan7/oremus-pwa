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
  partly unverified; see `docs/AUDIT_WAVE3.md` and `docs/LEGAL.md`. Do not
  claim a complete verbatim certification.
- `RouteAudioGuard` now also clears on `pageshow` (bfcache restore), and
  non-persistent `ListenBar` sessions call `onDismiss` on unmount. Outside-tap
  collapse waits for a completed pointerup within 10 px so touch scrolling
  does not dismiss the dock; modal dialogs and `JumpToCurrent` are ignored.
  Escape collapses the dock when no modal dialog is open and restores focus to
  the expand control. Cache presence is invalidated on forced status reads.
  These are non-audio UI fixes.

## Release status

`main` is still at `47808a3`; PR #51 (`7e61739`) remains open. This work is
stacked on that branch and has not been merged or tagged. Full pre-release
completion still requires an approved Office commons mapping, the daily
lectionary data import, and verified public-domain editions for the listed
core/Eucharistic prayers.
