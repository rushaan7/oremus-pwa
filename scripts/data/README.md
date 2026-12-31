# `scripts/data` source warning

`traditional-treasury.json` is a **stale 31-item source snapshot**. It is older than the
runtime 52-item `public/data/treasury/treasury-pack.json` and produces a different
Treasury item set on a fresh `scripts/ingest-treasury.ts` run.

Do not re-ingest `traditional-treasury.json` over the runtime pack without first
reconciling the two files. The Wave 1 audit repaired its Sacred Heart `lines.la`
English-in-Latin defect and added the `_warning` field at the top of the JSON, but the
file remains intentionally marked stale pending a full reconcile in a later wave.
