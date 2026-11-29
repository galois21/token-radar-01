import type { Protocol } from './snapshot.ts';
import { calibratePeers, selectPeers, valueProtocol } from './valuation.ts';

export const ESTIMATORS = [
  { id: 'global-median', label: 'Global ratio median (baseline)', description: 'TVL × training global median of mcap/TVL bounded to 0.05–8.' },
  { id: 'v2-adjusted-category', label: 'v2 adjusted category median', description: 'Frozen v2 formula: category median with >=5 peers, bounded growth, tracking maturity and missing-data adjustments.' },
  { id: 'category-median', label: 'Category ratio median', description: 'TVL × category bounded-ratio median with >=5 peers; training global median otherwise. No growth or age multipliers.' },
  { id: 'tvl-weighted-median', label: 'TVL-weighted ratio median', description: 'TVL × training bounded-ratio weighted median, each token weighted by its TVL.' },
  { id: 'log-tvl-ols', label: 'Log TVL OLS', description: 'OLS: ln(mcap) = intercept + slope × ln(TVL). Train-only centering; no ratio clipping of labels.' },
  { id: 'log-category-ridge', label: 'Log TVL + category ridge', description: 'Ridge lambda=10: ln(mcap) on train-standardized ln(TVL) and unscaled category indicators; intercept unpenalized. Unseen categories use zero indicator.' },
  { id: 'log-features-ridge', label: 'Log TVL + category + record features ridge', description: 'Same ridge lambda=10 plus standardized bounded 7d log-growth, capped tracking age and two missing-data indicators. Features fitted within each training fold.' },
] as const;
export type EstimatorId = typeof ESTIMATORS[number]['id'];
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const dollars = (n: number) => clamp(Math.round(n), 1, 1e14);
function continuous(p: Protocol, asOf: string, extra: boolean) {
  const features = [Math.log(p.tvl_usd)];
  if (extra) {
    const elapsed = p.listed_at === null ? NaN : Date.parse(asOf + 'T00:00:00Z') - Date.parse(p.listed_at + 'T00:00:00Z');
    features.push(Math.log(1 + clamp(p.change_7d ?? 0, -60, 120) / 100),
      Number.isFinite(elapsed) ? clamp(elapsed / 86400000, 0, 1095) / 1095 : 0,
      p.listed_at === null ? 1 : 0, p.change_7d === null ? 1 : 0);
  }
  return features;
}
function solve(a: number[][], b: number[]) {
  const matrix = a.map((row, i) => [...row, b[i]!]);
  for (let col = 0; col < b.length; col++) {
    let pivot = col;
    for (let row = col + 1; row < b.length; row++) if (Math.abs(matrix[row]![col]!) > Math.abs(matrix[pivot]![col]!)) pivot = row;
    if (Math.abs(matrix[pivot]![col]!) < 1e-12) throw new Error('Singular regression system');
    [matrix[col], matrix[pivot]] = [matrix[pivot]!, matrix[col]!];
    const scale = matrix[col]![col]!;
    for (let k = col; k <= b.length; k++) matrix[col]![k] /= scale;
    for (let row = 0; row < b.length; row++) {
      if (row === col) continue;
      const factor = matrix[row]![col]!;
      for (let k = col; k <= b.length; k++) matrix[row]![k] -= factor * matrix[col]![k]!;
    }
  }
  return matrix.map(row => row[b.length]!);
}
export function fitEstimator(id: EstimatorId, protocols: Protocol[], asOf: string) {
  const train = selectPeers(protocols), peers = calibratePeers(train);
  if (!ESTIMATORS.some(e => e.id === id)) throw new Error(`Unknown estimator: ${id}`);
  if (!train.length) throw new Error('Cannot fit an estimator without positive-cap peers');
  const parameters: { id: EstimatorId; n: number; lambda?: number; coefficients?: number[]; means?: number[]; scales?: number[]; categories?: string[]; global_multiple?: number; weighted_multiple?: number } = { id, n: train.length };
  if (id === 'global-median' || id === 'v2-adjusted-category' || id === 'category-median' || id === 'tvl-weighted-median') {
    parameters.global_multiple = peers.global;
    let weighted = peers.global;
    if (id === 'tvl-weighted-median') {
      const ordered = [...train].sort((a, b) => a.mcap_usd! / a.tvl_usd - b.mcap_usd! / b.tvl_usd || compare(a.slug, b.slug));
      const halfWeight = ordered.reduce((n, p) => n + p.tvl_usd, 0) / 2;
      let cumulative = 0;
      for (const p of ordered) {
        cumulative += p.tvl_usd;
        if (cumulative >= halfWeight) { weighted = clamp(p.mcap_usd! / p.tvl_usd, 0.05, 8); break; }
      }
      parameters.weighted_multiple = weighted;
    }
    return { parameters, predict(p: Protocol) {
      if (id === 'v2-adjusted-category') return valueProtocol(p, asOf, peers).implied_value_usd;
      const category = peers.categories[p.category ?? 'Uncategorized'];
      const multiple = id === 'tvl-weighted-median' ? weighted : id === 'category-median' && category && category.n >= 5 ? category.multiple : peers.global;
      return dollars(p.tvl_usd * multiple);
    } };
  }
  const extra = id === 'log-features-ridge', ridge = id !== 'log-tvl-ols';
  const raw = train.map(p => continuous(p, asOf, extra));
  // Center exact constants at their exact value: summation rounding must not turn
  // a zero-variance column into a ±1 column collinear with the intercept.
  const means = raw[0]!.map((value, j) => raw.every(row => row[j] === value) ? value : raw.reduce((sum, row) => sum + row[j]!, 0) / raw.length);
  const scales = means.map((mean, j) => Math.sqrt(raw.reduce((sum, row) => sum + (row[j]! - mean) ** 2, 0) / raw.length) || 1);
  const categories = ridge ? [...new Set(train.map(p => p.category ?? 'Uncategorized'))].sort(compare) : [];
  const encode = (p: Protocol) => [1, ...continuous(p, asOf, extra).map((n, j) => (n - means[j]!) / scales[j]!), ...categories.map(c => (p.category ?? 'Uncategorized') === c ? 1 : 0)];
  const x = train.map(encode), y = train.map(p => Math.log(p.mcap_usd!));
  const width = x[0]!.length, lambda = ridge ? 10 : 0;
  const a = Array.from({ length: width }, () => Array(width).fill(0));
  const b = Array(width).fill(0);
  for (let i = 0; i < x.length; i++) for (let j = 0; j < width; j++) {
    b[j] += x[i]![j]! * y[i]!;
    for (let k = 0; k < width; k++) a[j]![k] += x[i]![j]! * x[i]![k]!;
  }
  // A constant log-TVL column has no slope information; OLS then predicts mean ln(cap).
  if (!ridge && a[1]![1]! < 1e-12) a[1]![1] = 1;
  for (let j = 1; j < width; j++) a[j]![j] += lambda;
  const standardized = solve(a, b);
  // Expose raw-scale continuous coefficients for audit and exact OLS slope tests.
  const coefficients = [standardized[0]! - means.reduce((sum, n, j) => sum + standardized[j + 1]! * n / scales[j]!, 0),
    ...means.map((_, j) => standardized[j + 1]! / scales[j]!), ...standardized.slice(1 + means.length)];
  Object.assign(parameters, { lambda, coefficients, means, scales, categories });
  return { parameters, predict(p: Protocol) {
    const features = encode(p);
    const logCap = features.reduce((sum, n, j) => sum + n * standardized[j]!, 0);
    return dollars(Math.exp(clamp(logCap, 0, Math.log(1e14))));
  } };
}
