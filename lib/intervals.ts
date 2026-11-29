import type { Protocol } from './snapshot.ts';
import type { evaluateValuation } from './validation.ts';
import { calibratePeers, valueProtocol } from './valuation.ts';
const round = (n: number) => Math.round(n * 1e6) / 1e6;
export function empiricalQuantile(values: number[], q: number) {
  if (!values.length || !(q > 0 && q <= 1) || values.some(n => !Number.isFinite(n))) throw new Error('Quantile requires finite observations and 0 < q <= 1');
  return [...values].sort((a, b) => a - b)[Math.ceil(q * values.length) - 1]!;
}
export function calibratedBounds(predicted: number, factor: number) {
  if (!Number.isFinite(predicted) || predicted < 1 || predicted > 1e14 || !Number.isFinite(factor) || factor < 1) throw new Error('Invalid interval prediction/factor');
  return { low_usd: Math.max(1, Math.floor(predicted / factor)), high_usd: Math.min(1e14, Math.ceil(predicted * factor)) };
}
export function calibrateIntervals(validation: ReturnType<typeof evaluateValuation>, protocols: Protocol[], asOf: string) {
  const target = 0.8;
  const keys = ['leave_one_out', 'walk_forward'] as const;
  const bySlug = new Map(protocols.map(p => [p.slug, p]));
  const logQuantiles = keys.map(k => empiricalQuantile(validation[k].predictions.map(p => Math.abs(Math.log(p.predicted_usd / p.actual_usd))), target));
  // Separate cohorts overlap; never pool them as independent observations.
  const factor = Math.exp(Math.max(...logQuantiles));
  const predictions = {} as Record<typeof keys[number], ReturnType<typeof decorate>>;
  function decorate(key: typeof keys[number]) {
    return validation[key].predictions.map(p => {
      const record = bySlug.get(p.slug)!;
      const train = p.train_slugs.map(slug => bySlug.get(slug)!);
      const old = valueProtocol({ ...record, mcap_usd: null }, asOf, calibratePeers(train));
      const spread = old.valuation.confidence === 'medium' ? 0.35 : 0.55;
      return { ...p, interval: {
        legacy_spread: spread, legacy_low_usd: Math.max(1, Math.round(p.predicted_usd * (1 - spread))),
        legacy_high_usd: Math.min(1e14, Math.round(p.predicted_usd * (1 + spread))), ...calibratedBounds(p.predicted_usd, factor),
      } };
    });
  }
  const splits = {} as Record<typeof keys[number], { n: number; q80_rank: number; own_factor: number; before: ReturnType<typeof coverage>; after: ReturnType<typeof coverage> }>;
  function coverage(rows: ReturnType<typeof decorate>, legacy: boolean) {
    const covered = rows.filter(p => p.actual_usd >= (legacy ? p.interval.legacy_low_usd : p.interval.low_usd) && p.actual_usd <= (legacy ? p.interval.legacy_high_usd : p.interval.high_usd)).length;
    return { covered, coverage_pct: round(100 * covered / rows.length) };
  }
  keys.forEach((key, i) => {
    const rows = decorate(key); predictions[key] = rows;
    splits[key] = { n: rows.length, q80_rank: Math.ceil(target * rows.length), own_factor: Math.exp(logQuantiles[i]!), before: coverage(rows, true), after: coverage(rows, false) };
  });
  return {
    calibration: {
      method: 'max-split-absolute-log-error-q80', target_empirical_coverage_pct: 80, factor,
      quantile: 'Nearest rank ceil(0.8*n) of abs(ln(predicted/actual)) per LOO/WF; larger factor, no pooling.',
      bounds: 'max(1,floor(prediction/factor)) to min(1e14,ceil(prediction*factor)); raw-cap inclusive coverage.',
      nominal_lower_multiple: 1 / factor, nominal_upper_multiple: factor, nominal_width_pct_of_point: round(100 * (factor - 1 / factor)),
      previous: 'v3 +/-35% with >=5 training category peers and known age/growth, else +/-55%; rounded/clamped widths70%/110% of point.',
      splits,
      caveat: 'Empirical residual-calibrated range, not a confidence interval. Coverage reuses calibration residuals and model-selection holdouts; overlapping cohorts, single snapshot, no future coverage guarantee.',
    }, predictions,
  };
}
