import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parseSnapshot } from '../lib/snapshot.ts';
import { buildRadar } from '../lib/model.ts';
const available = existsSync(new URL('../lib/intervals.ts', import.meta.url)) && existsSync(new URL('../lib/launch-proxy.ts', import.meta.url));
test('v4 calibration and launch proxy modules exist', () => assert.ok(available));
if (available) {
  const { empiricalQuantile, calibratedBounds } = await import('../lib/intervals.ts');
  const { estimateLaunchProxy } = await import('../lib/launch-proxy.ts');
  const sample = (slug, category = 'Lending', token = false) => ({ slug, name: slug, category, chains: ['Base'], tvl_usd: 100, change_7d: 0, mcap_usd: null, listed_at: null, gecko_id: token ? slug : null, symbol: null });
  test('nearest-rank quantiles and outward-rounded bounded intervals match hand calculations', () => {
    assert.equal(empiricalQuantile([5, 1, 4, 3, 2], 0.8), 4);
    assert.equal(empiricalQuantile([2], 0.8), 2);
    assert.throws(() => empiricalQuantile([], 0.8));
    assert.throws(() => empiricalQuantile([1], 0));
    assert.deepEqual(calibratedBounds(101, 3), { low_usd: 33, high_usd: 303 });
    assert.deepEqual(calibratedBounds(1e14, 10), { low_usd: 1e13, high_usd: 1e14 });
    assert.deepEqual(calibratedBounds(1, 10), { low_usd: 1, high_usd: 10 });
  });
  test('category prevalence excludes the target, counts any marker, and falls back below20 peers', () => {
    const target = sample('target');
    const others = Array.from({ length: 20 }, (_, i) => sample('p' + i, 'Lending', i < 10));
    others[10].symbol = 'ONLY-SYMBOL';
    others[11].mcap_usd = 0;
    const p = estimateLaunchProxy(target, [...others, target]);
    assert.equal(p.token_launch_probability, 12 / 20);
    assert.equal(p.launch_probability_basis.scope, 'category');
    assert.equal(p.launch_probability_basis.reference_records, 20);
    const global = estimateLaunchProxy(target, [...others.slice(1), target, sample('extra', 'Dexs', true)]);
    assert.equal(global.launch_probability_basis.scope, 'global');
    assert.equal(global.token_launch_probability, 12 / 20);
    assert.equal(estimateLaunchProxy(sample('unknown', null), others).launch_probability_basis.scope, 'global');
    assert.equal(estimateLaunchProxy(target, [target]).token_launch_probability, null);
    assert.equal(estimateLaunchProxy(target, Array.from({ length: 20 }, (_, i) => sample('x'+i))).token_launch_probability, 0);
    assert.equal(estimateLaunchProxy(target, Array.from({ length: 20 }, (_, i) => sample('x'+i, 'Lending', true))).token_launch_probability, 1);
  });
  test('real v4 point estimates/ranks/holdout metrics equal frozen v3; intervals and proxies recompute independently', () => {
    const snapshot = parseSnapshot(readFileSync(new URL('../kit/input/snapshot.json', import.meta.url), 'utf8'));
    const radar = buildRadar(snapshot), c = radar.model.interval_calibration;
    const old = JSON.parse(readFileSync(new URL('./fixtures/v3-points.json', import.meta.url), 'utf8'));
    assert.equal(createHash('sha256').update(JSON.stringify(radar.rows.map(p => [p.slug, p.rank, p.implied_value_usd]))).digest('hex'), old.sha256);
    assert.deepEqual(radar.model.validation.leave_one_out.metrics, old.loo);
    assert.deepEqual(radar.model.validation.walk_forward.metrics, old.walk_forward);
    const factors = [];
    for (const key of ['leave_one_out', 'walk_forward']) {
      const predictions = radar.model.validation[key].predictions;
      const errors = predictions.map(p => Math.abs(Math.log(p.predicted_usd / p.actual_usd))).sort((a,b) => a-b);
      factors.push(Math.exp(errors[Math.ceil(0.8 * errors.length) - 1]));
      const covered = predictions.filter(p => p.actual_usd >= p.interval.low_usd && p.actual_usd <= p.interval.high_usd).length;
      const legacyCovered = predictions.filter(p => p.actual_usd >= p.interval.legacy_low_usd && p.actual_usd <= p.interval.legacy_high_usd).length;
      assert.equal(c.splits[key].after.covered, covered);
      assert.equal(c.splits[key].before.covered, legacyCovered);
      assert.ok(covered / predictions.length >= 0.8);
    }
    assert.equal(c.factor, Math.max(...factors));
    const membership = radar.model.launch_proxy.groups.flatMap(g => g.slugs);
    assert.deepEqual([...membership].sort(), radar.rows.map(p => p.slug).sort());
    for (const row of radar.rows) {
      assert.deepEqual({ low_usd: row.low_usd, high_usd: row.high_usd }, calibratedBounds(row.implied_value_usd, c.factor));
      const cat = snapshot.protocols.filter(p => p.slug !== row.slug && p.category === row.category);
      const pool = row.category !== null && cat.length >= 20 ? cat : snapshot.protocols.filter(p => p.slug !== row.slug);
      const k = pool.filter(p => p.gecko_id !== null || p.symbol !== null || p.mcap_usd !== null).length;
      assert.equal(row.token_launch_probability, k / pool.length);
      assert.equal(row.launch_probability_basis.observed_token_records, k);
      assert.equal(row.launch_probability_basis.reference_records, pool.length);
      const group = radar.model.launch_proxy.groups.find(g => g.slugs.includes(row.slug));
      assert.equal(group.probability, row.token_launch_probability);
      assert.equal(group.observed_token_records, k);
      assert.equal(group.reference_records, pool.length);
    }
    assert.equal(radar.rows.length, 198);
    assert.match(c.caveat, /not a confidence interval/i);
    assert.match(radar.model.launch_proxy.caveat, /not a prediction/i);
  });
}
