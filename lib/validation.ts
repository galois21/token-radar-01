import type { Protocol } from './snapshot.ts';
import { selectPeers, calibratePeers, valueProtocol } from './valuation.ts';

const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const round = (n: number) => Math.round(n * 1e6) / 1e6;
function median(values: number[]) {
  const a = [...values].sort((a, b) => a - b), mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid]! : (a[mid - 1]! + a[mid]!) / 2;
}
interface Prediction {
  slug: string; token: string; listed_at: string | null; train_n: number; train_slugs: string[];
  actual_usd: number; predicted_usd: number; baseline_usd: number;
}
function metrics(rows: Prediction[], field: 'predicted_usd' | 'baseline_usd') {
  if (!rows.length) return { n: 0, median_ape_pct: null, median_factor_error: null, within_2x_pct: null };
  const logErrors = rows.map(r => Math.abs(Math.log(r[field] / r.actual_usd)));
  return {
    n: rows.length,
    median_ape_pct: round(median(rows.map(r => 100 * Math.abs(r[field] - r.actual_usd) / r.actual_usd))),
    median_factor_error: round(Math.exp(median(logErrors))),
    within_2x_pct: round(100 * logErrors.filter(e => e <= Math.log(2)).length / rows.length),
  };
}
export type Predictor = (p: Protocol, train: Protocol[], asOf: string) => number;
function predict(p: Protocol, train: Protocol[], asOf: string, predictor?: Predictor): Prediction {
  const peers = calibratePeers(train);
  const masked = { ...p, mcap_usd: null };
  return {
    slug: p.slug, token: p.gecko_id ?? p.symbol!, listed_at: p.listed_at,
    train_n: train.length, train_slugs: train.map(p => p.slug).sort(compare),
    // Score against the raw market cap, including ratios beyond calibration's 0.05–8 cap.
    actual_usd: p.mcap_usd!, predicted_usd: predictor ? predictor(masked, train, asOf) : valueProtocol(masked, asOf, peers).implied_value_usd,
    baseline_usd: Math.min(1e14, Math.max(1, Math.round(p.tvl_usd * peers.global))),
  };
}
function report(predictions: Prediction[]) {
  return { metrics: metrics(predictions, 'predicted_usd'), baseline_metrics: metrics(predictions, 'baseline_usd'), predictions };
}
export function evaluateValuation(protocols: Protocol[], asOf: string, options: { min_training_peers?: number; predictor?: Predictor } = {}) {
  const minTraining = options.min_training_peers ?? 30;
  if (!Number.isSafeInteger(minTraining) || minTraining < 1) throw new Error('min_training_peers must be a positive integer');
  // Freeze token representatives before splitting; alternate protocol versions never enter another fold.
  const selected = selectPeers(protocols);
  const loo = selected.length < 2 ? [] : selected.map(p => predict(p, selected.filter(q => q.slug !== p.slug), asOf, options.predictor));
  const dated = selected.filter(p => p.listed_at !== null && p.listed_at <= asOf)
    .sort((a, b) => compare(a.listed_at!, b.listed_at!) || compare(a.slug, b.slug));
  const forward: Prediction[] = [];
  let warmup = 0;
  for (const p of dated) {
    // Strict date inequality keeps all same-day tokens in the test cohort, regardless of slug order.
    const train = dated.filter(q => q.listed_at! < p.listed_at!);
    if (train.length < minTraining) { warmup++; continue; }
    forward.push(predict(p, train, asOf, options.predictor));
  }
  return {
    version: 'heldout-v1', target: 'raw observed circulating market cap in the frozen snapshot',
    baseline: 'training global median of bounded mcap/TVL ratios × target TVL; no trend or maturity factors',
    coefficients: options.predictor ? 'Caller-selected estimator; coefficients and preprocessing fitted within each training fold. Reused holdouts also inform model selection; not an independent final test.' : 'v1 coefficients fixed before evaluation; no tuning or model selection on these holdouts',
    metrics_definition: 'median_ape_pct = median(100 × |prediction - actual| / actual); median_factor_error = exp(median(|ln(prediction / actual)|)); within_2x_pct = share with actual/2 <= prediction <= actual*2',
    peer_count: selected.length,
    leave_one_out: { method: 'leave-one-token-out; recalibrate from all other deduplicated token representatives', ...report(loo) },
    walk_forward: {
      method: 'listing-date ordered expanding-cohort holdout; train only on strictly earlier listed_at dates',
      min_training_peers: minTraining, dated_peer_count: dated.length,
      excluded_missing_date: selected.filter(p => p.listed_at === null).length,
      excluded_future_date: selected.filter(p => p.listed_at !== null && p.listed_at > asOf).length,
      warmup_count: warmup, ...report(forward),
    },
    limitations: [
      'Single snapshot: all TVL, market caps and 7-day changes are contemporaneous. This walk-forward is a listing-date ordered cohort stress test, not a historical backtest or proof of temporal forecasting skill.',
      'listed_at is the date tracking began for the chosen token representative, not a token launch date. Missing dates are excluded only from walk-forward; same-date cohorts never train on each other.',
      'Token representatives use current largest TVL; shared issuers and gecko-id/symbol aliases can remain unresolved. Selection and survivorship bias, plus missing market caps, limit generalization to pre-token launches.',
      options.predictor ? 'Estimator-specific preprocessing uses training data only. All errors score raw caps, without clipping truth. Assumed scenario bands are not calibrated confidence intervals.' : 'Small category cohorts use the training global median; all errors score raw caps, without clipping truth. Assumed scenario bands are not calibrated confidence intervals.',
    ],
  };
}
export function validationSummary(validation: ReturnType<typeof evaluateValuation>) {
  const { predictions: _loo, ...leaveOneOut } = validation.leave_one_out;
  const { predictions: _wf, ...walkForward } = validation.walk_forward;
  return { ...validation, leave_one_out: leaveOneOut, walk_forward: walkForward };
}
