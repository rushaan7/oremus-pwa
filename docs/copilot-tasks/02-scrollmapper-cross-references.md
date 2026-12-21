# Full Scrollmapper cross-references pack
Replace starter `CROSS_REFS` in `src/lib/bible/study.ts` with the full
scrollmapper/bible_databases cross_references dataset, ingested by
`scripts/ingest-bibles.ts` into a compact JSON pack (raw clone stays
gitignored), ranked by votes, loaded lazily in the verse drawer.
Verify: typecheck, lint, validate-packs, vitest, build — all exit 0.
