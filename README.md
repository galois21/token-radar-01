# token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/galois21/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/galois21/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

An offline token launch research dashboard covering 198 ranked candidates, all 758 snapshot records, and the 40 official watchlist records. v2 adds measured holdout validation and explicit hourly participation cost scenarios; valuations remain exploratory and both measured holdouts trail the baseline.

## Run it

```sh
node main.ts --input <input-directory> --output <output-directory>
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=hjx3234z&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>

# Implementation and validation

An offline research dashboard built from the competition's frozen DefiLlama snapshot. It ranks 198 records without token identifiers, accounts for all 758 protocols, and keeps the 40 official watchlist records in the board. Market references and excluded products are separate, inspectable views.

This repository publishes the verified v2. The checked-in dashboard uses the frozen snapshot; runtime inputs and outputs are provided through the entrypoint flags.

Run with Node.js 22.18 or later, using the standard library only:

```sh
node main.ts --input kit/input --output output/local-v2
```

Open `output/local-v2/dashboard/index.html` directly in a browser. The reproducible Docker verifier below writes its final result to `out/dashboard/index.html`. The page, data and assets work without a server or external network. A local preview for taking new screenshots skips screenshot copying and dossier construction:

```sh
node main.ts --input kit/input --output output/preview-v2 --preview
node --test tests/*.test.ts
node tools/check-output.ts out kit/input/snapshot.json
python3 tools/verify-sandbox.py
```

The sandbox verifier needs a local Docker engine and the pinned image already available; it never pulls images. Browser verification uses the existing local Playwright CLI and Chrome, with offline mode enabled. It does not install packages. The sandbox verifier recovers cleanup of its uid-65534-owned output subdirectories using the same uid in an isolated offline container. It runs twice under the published limits, inspects the actual sandbox configuration and compares every output filename, size and SHA-256. Evidence is saved to `verification/sandbox.json`; the complete first output stays in `out/`.

`board.json` holds ranked records and concrete conditional plans; `universe.json` accounts for every input record; `data.js` contains the browser data; `dossier.json` is written with the unmodified official `vendor/makefun-board.ts`. Measured validation and cost summaries are generated into `dashboard/evidence.js`, making the actual numbers visible in the official dossier source text. Full holdout predictions and training membership live in `board.json` under `model.validation`. Three genuine browser screenshots live in `screenshots/` and are copied into the output at execution time.

The implied value is a hypothetical circulating-cap proxy, not FDV or a user's airdrop allocation. The model uses deduplicated peer market-cap/TVL medians, bounded growth, tracking maturity and explicit missing-data adjustments. Scenario bands are assumptions, not statistical confidence intervals. The snapshot establishes no token date, campaign, point program, public access or reward. Farm steps are conditional category workflows with assumed budgets; records without a verified participation mechanism remain observation-only.

v2 adds leave-one-token-out and listing-date ordered walk-forward cohort holdouts, scored against raw market caps with a global-median baseline. The single snapshot cannot support a historical backtest; both measured holdouts trail the baseline, so valuations remain exploratory. Each candidate has an hourly cost verdict using explicitly assumed fees, active time, capital cost and labor value; rewards and net earnings remain unknown.

The local output checker implements the published constraints. The sealed official scorer and AI judge are not in the kit, so no official score is claimed. See `STEP1.md` for reconnaissance, `STEP2.md` for the historical v1 result, and `STEP3.md` for v2 measurements and remaining limitations.
