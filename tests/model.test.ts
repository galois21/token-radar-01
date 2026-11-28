import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const path = new URL('../lib/model.ts', import.meta.url);
const available = existsSync(path);
test('the local v1 data engine exists', () => assert.ok(available, 'v1 model is not implemented yet'));

if (available) {
  const { buildRadar, calibratePeers, valueProtocol } = await import('../lib/model.ts');
  const { parseSnapshot, classifyProtocol } = await import('../lib/snapshot.ts');
  const snapshot = parseSnapshot(readFileSync(new URL('../kit/input/snapshot.json', import.meta.url), 'utf8'));
  const result = buildRadar(snapshot);
  const sample = { slug: 'new-protocol', name: 'New Protocol', category: 'Lending', chains: ['Base'], tvl_usd: 10_000_000, change_7d: 10, mcap_usd: null, listed_at: '2025-11-14', gecko_id: null, symbol: null };

  test('all 758 inputs are accounted for exactly once, with all official 40 retained', () => {
    assert.equal(result.universe.length, 758);
    assert.equal(new Set(result.universe.map(p => p.slug)).size, 758);
    assert.equal(result.summary.raw_pre_token, 342);
    assert.equal(result.summary.existing, 416);
    assert.equal(result.summary.candidates, 198);
    assert.equal(result.summary.excluded, 144);
    assert.equal(result.summary.watchlist_covered, 40);
    for (const slug of snapshot.watchlist) assert.ok(result.rows.some(p => p.slug === slug));
    assert.equal(result.summary.candidates + result.summary.excluded + result.summary.existing, 758);
    assert.ok(result.universe.every(p => p.reason.length > 20));
  });
  test('one token identifier is sufficient evidence and missing market cap is not pre-token proof', () => {
    assert.equal(classifyProtocol({ ...sample, symbol: 'COIN' }, false).status, 'existing');
    assert.equal(classifyProtocol({ ...sample, gecko_id: 'coin' }, false).status, 'existing');
    assert.equal(classifyProtocol({ ...sample, mcap_usd: 1_000_000 }, false).status, 'existing');
  });
  test('versions and wrapper products are excluded, while mandated coverage has a visible caveat', () => {
    assert.equal(classifyProtocol({ ...sample, name: 'New Protocol V2' }, false).status, 'excluded');
    assert.equal(classifyProtocol({ ...sample, category: 'Liquid Staking' }, false).status, 'excluded');
    assert.equal(classifyProtocol({ ...sample, name: 'Wrapped Asset' }, false).status, 'excluded');
    const compulsory = classifyProtocol({ ...sample, category: 'Payments' }, true);
    assert.equal(compulsory.status, 'candidate');
    assert.equal(compulsory.eligibility, 'observe');
  });
  test('value ranks satisfy the published contract and farm plans carry cost and time', () => {
    assert.ok(result.rows.length >= 100);
    let previous = Infinity;
    for (const [i, row] of result.rows.entries()) {
      assert.equal(row.rank, i + 1);
      assert.ok(Number.isSafeInteger(row.implied_value_usd) && row.implied_value_usd > 0 && row.implied_value_usd <= 1e14);
      assert.ok(row.implied_value_usd <= previous);
      previous = row.implied_value_usd;
      assert.ok(row.low_usd <= row.implied_value_usd && row.high_usd >= row.implied_value_usd);
      assert.ok(row.farm_steps.length >= 3 && row.farm_steps.length <= 12);
      assert.ok(row.farm_steps.every(s => s.trim().length >= 20 && s.trim().length <= 600));
      assert.ok(row.plan.every(s => s.cost.length > 0 && s.time.length > 0 && s.risk.length > 0));
    }
    assert.ok(new Set(result.rows.map(p => p.implied_value_usd)).size > 1);
  });
  test('a hypothetical workflow never claims verified executable access', () => {
    assert.ok(result.rows.every(row => row.budget.executable === false));
    assert.ok(result.rows.filter(row => row.eligibility === 'conditional').every(row => row.budget.capital_usd === 100));
  });
  test('peers are deduplicated by token, never counted once per protocol version', () => {
    const peers = calibratePeers([
      { ...sample, slug: 'pool-one', symbol: 'ABC', mcap_usd: 10_000_000 },
      { ...sample, slug: 'pool-two', symbol: 'ABC', tvl_usd: 20_000_000, mcap_usd: 10_000_000 },
      { ...sample, slug: 'pool-three', symbol: 'XYZ', mcap_usd: 20_000_000 },
    ]);
    assert.equal(peers.count, 2);
    assert.ok(peers.global > 0 && Number.isFinite(peers.global));
  });
  test('unknown tracking age and extreme growth have explicit finite model treatment', () => {
    const peers = calibratePeers(snapshot.protocols);
    const unknown = valueProtocol({ ...sample, listed_at: null, change_7d: null }, snapshot.as_of, peers);
    assert.equal(unknown.valuation.age_days, null);
    assert.equal(unknown.valuation.confidence, 'low');
    assert.ok(unknown.valuation.data_multiplier < 1);
    const huge = valueProtocol({ ...sample, change_7d: 4448.4747 }, snapshot.as_of, peers);
    const capped = valueProtocol({ ...sample, change_7d: 120 }, snapshot.as_of, peers);
    assert.equal(huge.implied_value_usd, capped.implied_value_usd);
    assert.equal(huge.valuation.clamped_growth, 120);
  });
  test('ranking and full data bytes do not depend on protocol input order', () => {
    assert.deepEqual(buildRadar({ ...snapshot, protocols: [...snapshot.protocols].reverse() }), result);
  });
  test('input rejects invented watchlist slugs and duplicate protocol records', () => {
    assert.throws(() => parseSnapshot(JSON.stringify({ ...snapshot, watchlist: ['invented'] })), /watchlist/);
    assert.throws(() => parseSnapshot(JSON.stringify({ ...snapshot, protocols: [sample, sample] })), /duplicate/);
  });
}
