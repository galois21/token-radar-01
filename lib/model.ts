import { classifyProtocol } from './snapshot.ts';
import type { Snapshot } from './snapshot.ts';
import { farmPlan } from './farm.ts';
import { calibratePeers, valueProtocol } from './valuation.ts';
import { fitEstimator } from './estimators.ts';
import { calibrateIntervals, calibratedBounds } from './intervals.ts';
import { estimateLaunchProxy, summarizeLaunchProxies } from './launch-proxy.ts';
import { ACTIVE_ESTIMATOR, compareEstimators, comparisonSummary, SELECTION_CAVEAT } from './comparison.ts';
export { calibratePeers, valueProtocol } from './valuation.ts';

const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function buildRadar(snapshot: Snapshot) {
  const peers = calibratePeers(snapshot.protocols);
  const fitted = fitEstimator(ACTIVE_ESTIMATOR, snapshot.protocols, snapshot.as_of);
  const comparison = compareEstimators(snapshot.protocols, snapshot.as_of);
  const originalValidation = comparison.results.find(r => r.id === ACTIVE_ESTIMATOR)!.validation;
  const intervals = calibrateIntervals(originalValidation, snapshot.protocols, snapshot.as_of);
  const validation = { ...originalValidation,
    leave_one_out: { ...originalValidation.leave_one_out, predictions: intervals.predictions.leave_one_out },
    walk_forward: { ...originalValidation.walk_forward, predictions: intervals.predictions.walk_forward } };
  const watchlist = new Set(snapshot.watchlist);
  const classified = [...snapshot.protocols].sort((a, b) => compare(a.slug, b.slug)).map(p => ({ ...p, ...classifyProtocol(p, watchlist.has(p.slug)) }));
  const rows = classified.filter(p => p.status === 'candidate').map(p => {
    const legacy = valueProtocol(p, snapshot.as_of, peers);
    const implied = fitted.predict(p);
    return { ...p, implied_value_usd: implied, ...calibratedBounds(implied, intervals.calibration.factor), ...estimateLaunchProxy(p, snapshot.protocols),
      valuation: { estimator: ACTIVE_ESTIMATOR, intercept: fitted.parameters.coefficients![0]!, slope: fitted.parameters.coefficients![1]!,
        peer_n: fitted.parameters.n, peer_scope: 'global log-TVL regression', age_days: legacy.valuation.age_days, interval_factor: intervals.calibration.factor },
      ...farmPlan(p, p), rank: 0 };
  });
  rows.sort((a, b) => b.implied_value_usd - a.implied_value_usd || compare(a.slug, b.slug));
  rows.forEach((p, i) => { p.rank = i + 1; });
  const ranked = new Map(rows.map(p => [p.slug, p]));
  const universe = classified.map(p => ranked.get(p.slug) ?? p);
  const summary = {
    total: universe.length, raw_pre_token: snapshot.protocols.filter(p => p.gecko_id === null && p.symbol === null).length,
    candidates: rows.length, excluded: classified.filter(p => p.status === 'excluded').length, existing: classified.filter(p => p.status === 'existing').length,
    watchlist: watchlist.size, watchlist_covered: rows.filter(p => p.watchlist).length, early: rows.filter(p => p.tvl_usd < snapshot.floor_usd).length,
  };
  return {
    as_of: snapshot.as_of, source: snapshot.source, floor_usd: snapshot.floor_usd, summary,
    model: {
      version: 'log-cap-v4', validation, interval_calibration: intervals.calibration, launch_proxy: summarizeLaunchProxies(rows), comparison: comparisonSummary(comparison), fitted_parameters: fitted.parameters,
      global_peer_multiple: peers.global, peer_count: peers.count,
      formula: 'round(exp(intercept + slope × ln(TVL))), bounded to USD 1–1e14',
      assumptions: [
        'Hypothetical circulating market-cap proxy conditional on a launch; not FDV, a token forecast or personal airdrop value.',
        'Positive observed-cap peers are deduplicated by token using the largest-TVL record, excluding CEX. OLS fits raw ln(mcap) against ln(TVL); labels are not ratio-clipped.',
        'Each holdout refits preprocessing and coefficients on training tokens only. The active estimator ID is fixed after the documented seven-method comparison.',
        SELECTION_CAVEAT,
        'Selected by improving APE and factor error over baseline in both tests, then minimizing the sum of median factor errors. Category ridge has slightly better APE, but a worse combined factor score.',
        'The fitted positive slope makes candidate order equivalent to TVL order, subject to dollar-rounding ties. Category, growth and tracking age do not affect point estimates.',
        intervals.calibration.caveat,
        'Token-launch probabilities are snapshot record-level marker prevalences, using >=20 other category records or a global fallback. They are base-rate proxies, not predictions; point values, ranks and farm plans do not use them.',
        'Walk-forward orders tracking dates on one contemporaneous snapshot; it is not historical forecasting evidence. Tracking date is not founding or launch date.',
        'No launch, points, allocation, fees, audits or public access are verified. Farm budgets, time and hourly cost verdicts retain the same planning assumptions as v2.',
        'Missing parentProtocol prevents complete independence screening; every source record remains visible with its classification reason.',
      ],
    }, rows, universe,
  };
}
