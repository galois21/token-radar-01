import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { evaluateValuation } from '../lib/validation.ts';
const available = existsSync(new URL('../lib/estimators.ts', import.meta.url));
test('v3 estimator comparison exists', () => assert.ok(available));
if (available) {
  const { ESTIMATORS, fitEstimator } = await import('../lib/estimators.ts');
  const sample = (slug, tvl, cap, category = 'Lending') => ({ slug, name: slug, category, chains: ['Base'], tvl_usd: tvl, mcap_usd: cap, change_7d: 0, listed_at: '2020-01-01', gecko_id: slug, symbol: slug });
  test('log-TVL OLS recovers an exact power law and ignores target market cap', () => {
    const training = [sample('a', 100, 1000), sample('b', 1000, 100000), sample('c', 10000, 10000000)];
    const fit = fitEstimator('log-tvl-ols', training, '2026-11-14');
    const target = sample('target', 500, null);
    assert.equal(fit.predict(target), 25000);
    assert.equal(fit.predict({ ...target, mcap_usd: 1e14 }), 25000);
    assert.ok(Math.abs(fit.parameters.coefficients[1] - 2) < 1e-9);
    assert.equal(fit.predict({ ...target, tvl_usd: 1e20 }), 1e14);
  });
  test('OLS with ten identical TVLs uses zero slope and geometric mean cap', () => {
    const training = Array.from({ length: 10 }, (_, i) => sample('peer-' + i, 100, 100 * 2 ** i));
    const fit = fitEstimator('log-tvl-ols', training, '2026-11-14');
    assert.equal(fit.parameters.coefficients[1], 0);
    assert.equal(fit.predict(sample('target', 1000, null)), Math.round(100 * 2 ** 4.5));
  });
  test('TVL-weighted median and category fallback match hand calculations', () => {
    const training = [sample('a', 100, 100), sample('b', 1000, 2000), sample('c', 100, 800)];
    const target = sample('target', 100, null, 'Unseen');
    assert.equal(fitEstimator('tvl-weighted-median', training, '2026-11-14').predict(target), 200);
    assert.equal(fitEstimator('category-median', training, '2026-11-14').predict(target), 200);
  });
  test('ridge handles unseen categories, constant features and missing fields with finite deterministic predictions', () => {
    for (const id of ['log-category-ridge', 'log-features-ridge']) {
      const training = [sample('a', 100, 100), sample('b', 100, 1000), sample('c', 100, 10000)];
      const target = { ...sample('target', 100, null, 'Unseen'), listed_at: null, change_7d: null };
      const fit = fitEstimator(id, training, '2026-11-14');
      assert.ok(Number.isSafeInteger(fit.predict(target)) && fit.predict(target) > 0);
      assert.equal(fit.predict(target), fitEstimator(id, [...training].reverse(), '2026-11-14').predict(target));
    }
  });
  test('custom evaluator actually calls the supplied predictor with masked targets and fold-only training', () => {
    const input = [sample('a', 100, 100), sample('b', 100, 200), sample('c', 100, 400)];
    let calls = 0;
    const v = evaluateValuation(input, '2026-11-14', { predictor: (target, train) => {
      calls++;
      assert.equal(target.mcap_usd, null);
      assert.ok(!train.some(p => p.slug === target.slug));
      return 100;
    } });
    assert.equal(calls, 3);
    assert.deepEqual(v.leave_one_out.predictions.map(p => p.predicted_usd), [100, 100, 100]);
  });
  test('all seven fixed estimators ignore held-out labels and same-day/future labels in walk-forward', () => {
    const input = [sample('a', 100, 150), { ...sample('b', 200, 500), listed_at: '2021-01-01' },
      { ...sample('same-day', 300, 700), listed_at: '2021-01-01' }, { ...sample('future', 500, 2500), listed_at: '2022-01-01' }];
    for (const { id } of ESTIMATORS) {
      const options = { min_training_peers: 1, predictor: (p, train, date) => fitEstimator(id, train, date).predict(p) };
      const before = evaluateValuation(input, '2026-11-14', options);
      const targetChanged = evaluateValuation(input.map(p => p.slug === 'b' ? { ...p, mcap_usd: p.mcap_usd * 1000 } : p), '2026-11-14', options);
      assert.equal(before.leave_one_out.predictions.find(p => p.slug === 'b').predicted_usd, targetChanged.leave_one_out.predictions.find(p => p.slug === 'b').predicted_usd, id);
      const laterChanged = evaluateValuation(input.map(p => p.slug !== 'a' ? { ...p, mcap_usd: p.mcap_usd * 1000 } : p), '2026-11-14', options);
      assert.equal(before.walk_forward.predictions.find(p => p.slug === 'b').predicted_usd, laterChanged.walk_forward.predictions.find(p => p.slug === 'b').predicted_usd, id);
    }
  });
  test('every estimator uses identical real holdout targets and excludes target-token variants', () => {
    const snapshot = JSON.parse(readFileSync(new URL('../kit/input/snapshot.json', import.meta.url), 'utf8'));
    const base = evaluateValuation(snapshot.protocols, snapshot.as_of);
    for (const { id } of ESTIMATORS) {
      const v = evaluateValuation(snapshot.protocols, snapshot.as_of, { predictor: (p, train) => fitEstimator(id, train, snapshot.as_of).predict(p) });
      for (const method of ['leave_one_out', 'walk_forward']) {
        assert.equal(v[method].metrics.n, method === 'leave_one_out' ? 119 : 57);
        assert.deepEqual(v[method].predictions.map(p => [p.slug, p.actual_usd, p.train_slugs]), base[method].predictions.map(p => [p.slug, p.actual_usd, p.train_slugs]));
      }
    }
  });
}
