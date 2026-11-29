import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

test('the actual entrypoint writes a self-contained preview from an arbitrary working directory', () => {
  const main = new URL('../main.ts', import.meta.url);
  assert.ok(existsSync(main), 'main.ts does not exist yet');
  const out = mkdtempSync(join(tmpdir(), 'radar-program-test-'));
  try {
    const run = spawnSync(process.execPath, [main.pathname, '--input', new URL('../kit/input', import.meta.url).pathname, '--output', out, '--preview'], { cwd: tmpdir(), encoding: 'utf8', timeout: 120_000 });
    assert.equal(run.status, 0, run.stderr);
    const board = JSON.parse(readFileSync(join(out, 'board.json'), 'utf8'));
    const universe = JSON.parse(readFileSync(join(out, 'universe.json'), 'utf8'));
    assert.equal(board.rows.length, 198);
    assert.equal(universe.protocols.length, 758);
    assert.ok(readFileSync(join(out, 'data.js'), 'utf8').startsWith('window.RADAR='));
    assert.ok(existsSync(join(out, 'dashboard/index.html')));
    assert.ok(!existsSync(join(out, 'dossier.json')), 'preview must not fabricate a dossier or screenshots');
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test('official dossier contains computed holdout metrics and hourly cost evidence as dashboard source', () => {
  const out = mkdtempSync(join(tmpdir(), 'radar-dossier-test-'));
  try {
    const run = spawnSync(process.execPath, [new URL('../main.ts', import.meta.url).pathname, '--input', new URL('../kit/input/snapshot.json', import.meta.url).pathname, '--output', out], { cwd: tmpdir(), encoding: 'utf8', timeout: 120_000 });
    assert.equal(run.status, 0, run.stderr);
    assert.ok(existsSync(join(out, 'dashboard/evidence.js')), 'numeric holdout evidence must be inside dossier-visible dashboard sources');
    const source = readFileSync(join(out, 'dashboard/evidence.js'), 'utf8');
    const evidence = JSON.parse(source.slice('window.RADAR_EVIDENCE='.length).trim().replace(/;$/, ''));
    const board = JSON.parse(readFileSync(join(out, 'board.json'), 'utf8'));
    for (const method of ['walk_forward', 'leave_one_out']) {
      assert.deepEqual(evidence.validation[method].metrics, board.model.validation[method].metrics);
      assert.deepEqual(evidence.validation[method].baseline_metrics, board.model.validation[method].baseline_metrics);
    }
    assert.deepEqual(evidence.comparison, board.model.comparison);
    assert.equal(evidence.comparison.methods.length, 7);
    assert.equal(evidence.comparison.selected, 'log-tvl-ols');
    assert.deepEqual(evidence.interval_calibration, board.model.interval_calibration);
    assert.deepEqual(evidence.launch_proxy, board.model.launch_proxy);
    assert.equal(evidence.launch_proxy.groups.flatMap(g => g.slugs).length, 198);
    for (const row of board.rows) {
      const g = evidence.launch_proxy.groups.find(g => g.slugs.includes(row.slug));
      assert.equal(g.probability, row.token_launch_probability, 'all198 individual probabilities enter dossier through explicit group membership');
    }
    const dossier = JSON.parse(readFileSync(join(out, 'dossier.json'), 'utf8'));
    assert.ok(dossier.text.includes(source.trim()), 'generated numbers must survive official dossier serialization');
    assert.ok(!dossier.text.includes('[Cut at '));
    assert.equal(evidence.economics.verdict_count, 198);
    assert.equal(evidence.economics.scenarios.find(p => p.eligibility === 'conditional').economics.assumed_hourly_rate_usd, 20);
  } finally { rmSync(out, { recursive: true, force: true }); }
});
