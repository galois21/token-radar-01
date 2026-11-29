# token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/galois21/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/galois21/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

An offline token launch research dashboard covering 198 ranked candidates, all 758 snapshot records, and the 40 official watchlist records. Local v4 retains the v3-selected log TVL OLS: LOO median APE 84.57% / factor 3.36×; cohort walk-forward 79.29% / 2.84×. Both improve on the global-median baseline in this reused-holdout comparison. v4 adds empirical residual ranges and snapshot peer token-marker prevalence proxies. Hourly participation cost scenarios are unchanged.

## Run it

```sh
node main.ts --input <input-directory> --output <output-directory>
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=hjx3234z&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>

# Implementation and validation

An offline research dashboard built from the competition's frozen DefiLlama snapshot. It ranks 198 records without token identifiers, accounts for all 758 protocols, and keeps the 40 official watchlist records in the board. Market references and excluded products are separate, inspectable views.

The existing external submission is v2 (STEP4.md); these uncommitted local files are v4 and have not been submitted. The checked-in dashboard uses the frozen snapshot; runtime inputs and outputs are provided through the entrypoint flags.

Run with Node.js 22.18 or later, using the standard library only:

```sh
node main.ts --input kit/input --output output/local-v4
```

Open `output/local-v4/dashboard/index.html` directly in a browser. The reproducible Docker verifier below writes its final result to `out/dashboard/index.html`. The page, data and assets work without a server or external network. A local preview for taking new screenshots skips screenshot copying and dossier construction:

```sh
node main.ts --input kit/input --output output/preview-v4 --preview
node --test tests/*.test.ts
node tools/check-output.ts out kit/input/snapshot.json
python3 tools/verify-sandbox.py
```

The sandbox verifier needs a local Docker engine and the pinned image already available; it never pulls images. Browser verification uses the existing local Playwright CLI and Chrome, with offline mode enabled. It does not install packages. The sandbox verifier recovers cleanup of its uid-65534-owned output subdirectories using the same uid in an isolated offline container. It runs twice under the published limits, inspects the actual sandbox configuration and compares every output filename, size and SHA-256. Evidence is saved to `verification/sandbox.json`; the complete first output stays in `out/`.

`board.json` holds ranked records and concrete conditional plans; `universe.json` accounts for every input record; `data.js` contains the browser data; `dossier.json` is written with the unmodified official `vendor/makefun-board.ts`. Measured validation and cost summaries are generated into `dashboard/evidence.js`, making the actual numbers visible in the official dossier source text. Full holdout predictions and training membership live in `board.json` under `model.validation`. Three genuine browser screenshots live in `screenshots/` and are copied into the output at execution time.

The implied value is a hypothetical circulating-cap proxy, not FDV or a user's airdrop allocation. The selected model fits raw ln(market cap) on ln(TVL) for 119 deduplicated token peers. Full-snapshot coefficients are intercept 7.78813207431582 and slope 0.47207595427668414. Category, growth and age do not affect point estimates; the positive slope makes candidate order equivalent to TVL order, subject to dollar-rounding ties. Empirical ranges divide/multiply the unchanged point estimate by 11.845743: the larger nearest-rank80% absolute log-residual factor from LOO119 and cohort57. Same-sample coverage is 80.67%/80.70%, versus20.17%/24.56% for the old bands. These are residual-calibrated ranges, not confidence intervals or future coverage guarantees. The snapshot establishes no token date, campaign, point program, public access or reward. Farm steps are conditional category workflows with assumed budgets; records without a verified participation mechanism remain observation-only.

The fixed leave-one-token-out119 and strictly earlier listing-date cohort57 folds compare the baseline, frozen v2, category median, TVL-weighted median, log TVL OLS, category ridge and feature ridge (lambda=10). Each fold fits only its training tokens. Selection requires lower median APE and factor error than baseline in both folds, then minimizes the sum of median factor errors. Category ridge has slightly lower APE, but OLS has the lower combined factor score. Full experiments are generated with `node tools/compare-estimators.ts`; compact seven-method metrics enter the dashboard and official-format dossier.

The reused holdouts also informed model selection: this is exploratory evidence, not an unbiased final test. A single snapshot cannot support a historical backtest. Interval coverage is measured on the residuals used to calibrate it; even the selected model has substantial errors. Each candidate retains the v2 hourly cost verdict; rewards and net earnings remain unknown.

Each candidate has a reference-only token-launch probability proxy: other same-category records with any token marker divided by all other same-category records, using at least20 peers or a global fallback. It measures snapshot record prevalence, has no future horizon, and is not a launch prediction. The dashboard shows its numerator/denominator; the dossier includes all198 values through explicit cohort membership. Point estimates, ranks, farm plans and cost verdicts do not use this rate.

The local output checker implements the published constraints. The sealed official scorer and AI judge are not in the kit, so no official score is claimed. See `STEP1.md` for reconnaissance, `STEP2.md` for the historical v1 result, `STEP3.md` for historical v2 measurements, `STEP4.md` for the earlier submission, `STEP5.md` for historical v3 measurements, and `STEP6.md` for local v4 calibration, proxy measurements and limitations.
