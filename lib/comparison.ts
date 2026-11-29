import type { Protocol } from './snapshot.ts';
import { ESTIMATORS, fitEstimator } from './estimators.ts';
import { evaluateValuation, validationSummary } from './validation.ts';

// Chosen in the documented local experiment, then fixed for all predictions/folds.
export const ACTIVE_ESTIMATOR = 'log-tvl-ols' as const;
export const SELECTION_RULE = 'Beat baseline median APE and median factor error on BOTH fixed holdouts; among qualifiers minimize sum of median factor errors, then estimator id. No hyperparameter search.';
export const SELECTION_CAVEAT = 'These reused holdouts are used for model selection. This is an exploratory comparison, not an unbiased final test or a historical backtest.';
export function compareEstimators(protocols: Protocol[], asOf: string) {
  const results = ESTIMATORS.map(method => ({ ...method, validation: evaluateValuation(protocols, asOf,
    { predictor: (p, train, date) => fitEstimator(method.id, train, date).predict(p) }) }));
  const baseline = results[0]!.validation;
  const qualifies = results.filter(r => [r.validation.leave_one_out, r.validation.walk_forward].every((v, i) => {
    const b = [baseline.leave_one_out, baseline.walk_forward][i]!.metrics, m = v.metrics;
    return m.n === b.n && m.median_ape_pct !== null && b.median_ape_pct !== null && m.median_factor_error !== null && b.median_factor_error !== null && m.median_ape_pct < b.median_ape_pct && m.median_factor_error < b.median_factor_error;
  }));
  const score = (r: typeof results[number]) => r.validation.leave_one_out.metrics.median_factor_error! + r.validation.walk_forward.metrics.median_factor_error!;
  qualifies.sort((a, b) => score(a) - score(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { selected: qualifies[0]?.id ?? 'global-median', selection_rule: SELECTION_RULE, caveat: SELECTION_CAVEAT, results };
}
export function comparisonSummary(comparison: ReturnType<typeof compareEstimators>) {
  return { selected: comparison.selected, selection_rule: comparison.selection_rule, caveat: comparison.caveat,
    methods: comparison.results.map(({ validation, description: _description, ...method }) => ({ ...method,
      leave_one_out: validationSummary(validation).leave_one_out.metrics,
      walk_forward: validationSummary(validation).walk_forward.metrics })) };
}
