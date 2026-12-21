# Expand weekday lectionary references
Mirror of GitHub Issue #1. Index: `public/data/treasury/treasury-pack.json`
(`readingsIndex`), source `scripts/data/traditional-treasury.json`,
auto-select in `MissalView` (`src/components/treasury/TreasuryViews.tsx`).
Add Advent ferias 17-24 Dec + Lent/Easter weekdays; references only
(no copyrighted text); keep Hebrew->Vulgate psalm bridge.
Verify: typecheck, lint, validate-packs, vitest, build — all exit 0.
