import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildRadar } from '../lib/model.ts';
import { parseSnapshot } from '../lib/snapshot.ts';
import { fitEstimator } from '../lib/estimators.ts';

const snapshot = parseSnapshot(readFileSync(new URL('../kit/input/snapshot.json', import.meta.url), 'utf8'));
test('active model uses selected OLS for every candidate and independently refits every holdout', () => {
  const radar = buildRadar(snapshot), fit = fitEstimator('log-tvl-ols', snapshot.protocols, snapshot.as_of);
  assert.equal(radar.model.version, 'log-cap-v4');
  assert.equal(radar.model.comparison.selected, 'log-tvl-ols');
  assert.equal(radar.model.comparison.methods.length, 7);
  for (const [i, row] of radar.rows.entries()) {
    assert.equal(row.implied_value_usd, fit.predict(row));
    assert.equal(row.rank, i + 1);
    if (i) assert.ok(radar.rows[i - 1].implied_value_usd > row.implied_value_usd || radar.rows[i - 1].implied_value_usd === row.implied_value_usd && radar.rows[i - 1].slug < row.slug);
  }
  for (const key of ['leave_one_out', 'walk_forward']) {
    const r = radar.model.validation[key];
    assert.ok(r.metrics.median_ape_pct < r.baseline_metrics.median_ape_pct);
    assert.ok(r.metrics.median_factor_error < r.baseline_metrics.median_factor_error);
    for (const p of r.predictions) {
      const target = snapshot.protocols.find(q => q.slug === p.slug);
      const train = snapshot.protocols.filter(q => p.train_slugs.includes(q.slug));
      assert.equal(p.predicted_usd, fitEstimator('log-tvl-ols', train, snapshot.as_of).predict({ ...target, mcap_usd: null }));
    }
  }
  assert.match(radar.model.validation.coefficients, /model selection/i);
});

test('all classification, eligibility, farm plans and cost fields remain identical to v2', () => {
  const before = JSON.parse(readFileSync(new URL('./fixtures/v2-invariants.json', import.meta.url), 'utf8'));
  const radar = buildRadar(snapshot);
  const digest = (rows, fields) => createHash('sha256').update(JSON.stringify([...rows].sort((a, b) => a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0).map(p => Object.fromEntries(fields.map(k => [k, p[k]]))))).digest('hex');
  assert.equal(radar.rows.length, 198);
  assert.equal(radar.universe.length, 758);
  assert.equal(radar.summary.watchlist_covered, 40);
  assert.equal(digest(radar.rows, before.farm_fields), before.farm_sha256, 'all198 farm and cost fields match frozen v2');
  assert.equal(digest(radar.universe, before.classification_fields), before.classification_sha256, 'all758 classifications match frozen v2');
  for (const file of ['farm', 'snapshot']) assert.equal(createHash('sha256').update(readFileSync(new URL('../lib/' + file + '.ts', import.meta.url))).digest('hex'), before[file + '_source_sha256']);
});
