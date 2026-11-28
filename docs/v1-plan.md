# Local v1 implementation plan

Approved scope: STEP1.md and the user's Step 2 instruction. Local artifacts only; no repository, account, wallet, key, submission or upload.

Design: an offline research desk with a cool blue palette, a ranked candidate table, market references and an exclusion ledger. All 758 protocols remain inspectable. A protocol missing both token identifiers is a record-level candidate, not proof of a future token. Public product/version filters narrow the candidate board; the official 40 always remain covered.

- [x] Write and run failing Node tests for classification, complete universe accounting, stable valuation, missing data, peer deduplication and farm-plan constraints.
- [x] Implement `lib/snapshot.ts`, `lib/model.ts`, `lib/farm.ts` and root `main.ts`, standard library only; vendor only the official dossier helper.
- [x] Implement the three offline dashboard files, with sorting, search, filters, detail and model views. The frontend worker was stopped without changes; the main agent implemented the frontend and verification.
- [x] Generate a preview without screenshots, inspect the actual page with Chrome, test interactions and capture three genuine 1440×900 images.
- [x] Rebuild the complete output with the fixed screenshots. Validate schema, all seven published gate categories and exact dossier reconstruction locally; these are self-checks, not the sealed official scorer.
- [x] Run twice in the pinned Node Docker image with `--network none`, one CPU, 1024 MB, read-only code/input and a 120-second deadline; compare every output path, size and SHA-256.
- [x] Record row counts, runtime, memory limit and OOM status, artifact sizes and limitations in `STEP2.md` and machine-readable verification artifacts. Stop.

Valuation: hypothetical circulating-cap proxy = TVL × median observed peer mcap/TVL × bounded seven-day trend × tracking maturity × missing-data adjustment. Deduplicate peer observations by token identifier, disclose the cohort and its size, and publish scenario ranges as assumptions. The model never predicts a distribution or token date. Farm plans are conditional workflows with an assumed reusable $100 principal, a $15 fee stop and a 28-day observation period; unsupported or non-public-access categories receive explicit observe-only plans.

Frontend data contract: `window.RADAR` supplies `summary`, `model`, `rows` and `universe`; full data stays outside `dashboard/` to preserve the dossier source budget. The page source and screenshots explain the model and plan assumptions.
