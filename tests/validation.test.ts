import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { buildRadar, calibratePeers, valueProtocol } from '../lib/model.ts';
import { parseSnapshot } from '../lib/snapshot.ts';

const available = existsSync(new URL('../lib/validation.ts', import.meta.url));
test('v2 exposes real held-out valuation evaluation', () => assert.ok(available));
if (available) {
  const { evaluateValuation } = await import('../lib/validation.ts');
  const peer = (slug, ratio, listed_at = '2019-01-01') => ({ slug, name: slug, category: 'Lending', chains: ['Base'], tvl_usd: 100, mcap_usd: 100 * ratio, gecko_id: slug, symbol: slug.toUpperCase(), listed_at, change_7d: 0 });
  const asOf = '2026-11-14';
  test('leave-one-out metrics match hand arithmetic on raw market caps', () => {
    const v = evaluateValuation([peer('a', 1), peer('b', 2), peer('c', 4)], asOf);
    const loo = v.leave_one_out;
    assert.equal(loo.metrics.n, 3);
    assert.deepEqual(loo.predictions.map(p => p.predicted_usd), [300, 250, 150]);
    assert.equal(loo.metrics.median_ape_pct, 62.5);
    assert.ok(Math.abs(loo.metrics.median_factor_error - 8 / 3) < 1e-6);
    assert.ok(Math.abs(loo.metrics.within_2x_pct - 100 / 3) < 1e-6);
  });
  test('held-out token and its alternate versions never re-enter training', () => {
    const input = [peer('a', 1), peer('b', 2), peer('c', 4), { ...peer('a-version', 1000), gecko_id: 'a', tvl_usd: 50 }];
    const a = evaluateValuation(input, asOf).leave_one_out.predictions.find(p => p.slug === 'a');
    const changed = evaluateValuation(input.map(p => p.gecko_id === 'a' ? { ...p, mcap_usd: p.mcap_usd * 1000 } : p), asOf).leave_one_out.predictions.find(p => p.slug === 'a');
    assert.equal(a.predicted_usd, changed.predicted_usd);
    assert.deepEqual(a.train_slugs, ['b', 'c']);
    assert.equal(changed.actual_usd, 100000, 'truth must not be clipped to the calibration ratio cap');
  });
  test('walk-forward uses only strictly earlier dates and holds same-day peers together', () => {
    const input = [peer('a', 1, '2018-01-01'), peer('b', 2, '2019-01-01'), peer('same-day', 8, '2019-01-01'), peer('c', 4, '2020-01-01'), peer('unknown', 3, null)];
    const v = evaluateValuation(input, asOf, { min_training_peers: 1 });
    const wf = v.walk_forward;
    assert.equal(wf.metrics.n, 3);
    assert.equal(wf.excluded_missing_date, 1);
    assert.equal(wf.warmup_count, 1);
    for (const row of wf.predictions) {
      assert.ok(row.train_slugs.every(slug => input.find(p => p.slug === slug).listed_at < row.listed_at));
      assert.ok(!row.train_slugs.includes(row.slug));
    }
    assert.deepEqual(wf.predictions.find(p => p.slug === 'b').train_slugs, ['a']);
    assert.deepEqual(wf.predictions.find(p => p.slug === 'same-day').train_slugs, ['a']);
    const b1 = wf.predictions.find(p => p.slug === 'b');
    const b2 = evaluateValuation(input.map(p => p.slug === 'same-day' || p.slug === 'c' ? { ...p, mcap_usd: p.mcap_usd * 500 } : p), asOf, { min_training_peers: 1 }).walk_forward.predictions.find(p => p.slug === 'b');
    assert.equal(b1.predicted_usd, b2.predicted_usd);
    assert.match(v.limitations.join(' '), /single snapshot/i);
  });
  test('empty and tiny peer pools report unavailable metrics, never fictitious accuracy', () => {
    for (const input of [[], [peer('only', 1)]]) {
      const v = evaluateValuation(input, asOf);
      assert.equal(v.leave_one_out.metrics.n, 0);
      assert.equal(v.leave_one_out.metrics.median_ape_pct, null);
      assert.equal(v.walk_forward.metrics.median_factor_error, null);
    }
  });
  test('real 119-peer evaluation is deterministic and every fold can be independently recomputed', () => {
    const snapshot = parseSnapshot(readFileSync(new URL('../kit/input/snapshot.json', import.meta.url), 'utf8'));
    const v = evaluateValuation(snapshot.protocols, snapshot.as_of);
    assert.equal(v.leave_one_out.metrics.n, 119);
    assert.deepEqual(v, evaluateValuation([...snapshot.protocols].reverse(), snapshot.as_of));
    assert.deepEqual(buildRadar(snapshot).model.validation.leave_one_out.baseline_metrics, v.leave_one_out.baseline_metrics);
    for (const method of [v.leave_one_out, v.walk_forward]) {
      assert.equal(method.predictions.length, method.metrics.n);
      for (const row of method.predictions) {
        const target = snapshot.protocols.find(p => p.slug === row.slug);
        const training = snapshot.protocols.filter(p => row.train_slugs.includes(p.slug));
        assert.equal(row.actual_usd, target.mcap_usd);
        assert.equal(valueProtocol({ ...target, mcap_usd: null }, snapshot.as_of, calibratePeers(training)).implied_value_usd, row.predicted_usd);
        if (method === v.walk_forward) {
          assert.ok(training.every(p => p.listed_at !== null && p.listed_at < target.listed_at));
          assert.ok(training.length >= 30);
        }
      }
      assert.ok(method.predictions.every(p => p.train_slugs.length === p.train_n && !p.train_slugs.includes(p.slug)));
      const ape = method.predictions.map(p => 100 * Math.abs(p.predicted_usd - p.actual_usd) / p.actual_usd).sort((a, b) => a - b);
      const mid = Math.floor(ape.length / 2);
      const expected = ape.length % 2 ? ape[mid] : (ape[mid - 1] + ape[mid]) / 2;
      assert.ok(Math.abs(method.metrics.median_ape_pct - expected) < 1e-6);
    }
  });
}

test('all candidate cost verdicts reconcile active hours, fees, capital and time with unknown rewards', () => {
  const snapshot = parseSnapshot(readFileSync(new URL('../kit/input/snapshot.json', import.meta.url), 'utf8'));
  for (const row of buildRadar(snapshot).rows) {
    const e = row.economics;
    assert.ok(e, `missing cost verdict for ${row.slug}`);
    const conditional = row.eligibility === 'conditional';
    assert.deepEqual(e.active_minutes, conditional ? { min: 120, max: 145 } : { min: 75, max: 90 });
    assert.equal(e.assumed_hourly_rate_usd, 20);
    assert.equal(e.reward_usd, null);
    assert.equal(e.net_reward_usd_per_hour, null);
    assert.equal(e.verdict_code, 'defer-unverified-reward');
    assert.ok(e.verdict.includes('unknown'));
    assert.equal(e.fee_ceiling_usd, row.budget.fee_limit_usd);
    const opp = row.budget.capital_usd * e.assumed_capital_apr * row.budget.period_days / 365;
    assert.ok(Math.abs(e.capital_opportunity_cost_usd - opp) < 1e-6);
    const cash = row.budget.fee_limit_usd + opp;
    assert.ok(Math.abs(e.cost_before_labor_usd_per_hour.min - cash / (e.active_minutes.max / 60)) < 1e-6);
    assert.ok(Math.abs(e.all_in_cost_usd_per_hour.max - (cash / (e.active_minutes.min / 60) + 20)) < 1e-6);
    assert.ok(Math.abs(e.break_even_reward_usd.max - (cash + 20 * e.active_minutes.max / 60)) < 1e-6);
    assert.ok(row.farm_steps.some(s => s.includes('Cost verdict')));
  }
});
