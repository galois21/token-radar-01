// A local check of published constraints for this PNG-based local entry, not the sealed make.fun scorer.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { buildDossier } from '../vendor/makefun-board.ts';

const output = resolve(process.argv[2] ?? 'out');
const input = resolve(process.argv[3] ?? 'kit/input/snapshot.json');
const snapshot = JSON.parse(readFileSync(input, 'utf8'));
const names = new Set(snapshot.protocols.map(p => p.slug));
const digest = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
const plain = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;
function files(dir: string): { path: string; size: number; sha256: string }[] {
  const all: { path: string; size: number; sha256: string }[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    assert.ok(plain.test(e.name), `Unsafe output name ${e.name}`);
    const p = join(dir, e.name);
    if (e.isDirectory()) all.push(...files(p));
    else {
      assert.ok(e.isFile(), `${p} is not a regular file`);
      assert.ok((lstatSync(p).mode & 0o444) === 0o444, `${p} is not world-readable`);
      const b = readFileSync(p); all.push({ path: relative(output, p), size: b.byteLength, sha256: digest(b) });
    }
  }
  return all.sort((a, b) => Buffer.compare(Buffer.from(a.path), Buffer.from(b.path)));
}
const boardBytes = readFileSync(join(output, 'board.json'));
assert.ok(boardBytes.length <= 8 * 1024 * 1024, 'board byte cap');
const board = JSON.parse(boardBytes.toString());
const rows = Array.isArray(board) ? board : board.rows;
assert.ok(Array.isArray(rows) && rows.length >= 100 && rows.length <= 4000, 'board row count');
assert.equal(new Set(rows.map(r => r.slug)).size, rows.length, 'unique board slugs');
const ordered = [...rows].sort((a, b) => a.rank - b.rank);
ordered.forEach((r, i) => {
  assert.ok(names.has(r.slug) && plain.test(r.slug), `unknown slug ${r.slug}`);
  assert.ok(typeof r.name === 'string' && r.name.trim().length > 0, 'name');
  assert.equal(r.rank, i + 1, 'contiguous ranks');
  assert.ok(Number.isSafeInteger(r.implied_value_usd) && r.implied_value_usd > 0 && r.implied_value_usd <= 1e14, 'value range');
  if (i) assert.ok(ordered[i - 1].implied_value_usd >= r.implied_value_usd, 'descending rank/value');
  assert.ok(Array.isArray(r.farm_steps) && r.farm_steps.length >= 3 && r.farm_steps.length <= 12, 'farm step count');
  assert.ok(r.farm_steps.every(s => typeof s === 'string' && s.trim().length >= 20 && s.trim().length <= 600), 'farm step length');
  assert.ok(r.plan.every(s => s.cost && s.time && s.risk), 'plan evidence');
});
assert.ok(new Set(rows.map(r => r.implied_value_usd)).size > 1, 'board is not flat');
assert.ok(snapshot.watchlist.every(slug => rows.some(r => r.slug === slug)), 'watchlist coverage');
const universe = JSON.parse(readFileSync(join(output, 'universe.json'), 'utf8'));
assert.equal(universe.protocols.length, names.size, 'complete universe');
assert.equal(new Set(universe.protocols.map(p => p.slug)).size, names.size, 'unique universe');
assert.ok(universe.protocols.every(p => names.has(p.slug) && ['candidate', 'existing', 'excluded'].includes(p.status) && p.reason.length > 20), 'accountable classifications');
assert.deepEqual(universe.protocols.filter(p => p.status === 'candidate').map(p => p.slug).sort(), rows.map(p => p.slug).sort(), 'board and ledger agree');

const evidenceSource = readFileSync(join(output, 'dashboard/evidence.js'), 'utf8');
assert.ok(evidenceSource.startsWith('window.RADAR_EVIDENCE='), 'generated dossier evidence');
const evidence = JSON.parse(evidenceSource.slice('window.RADAR_EVIDENCE='.length).trim().replace(/;$/, ''));
const dataSource = readFileSync(join(output, 'data.js'), 'utf8');
const data = JSON.parse(dataSource.slice('window.RADAR='.length).trim().replace(/;$/, ''));
assert.equal(rows.length, 198, 'v3 retains 198 ranked records');
assert.equal(evidence.input_sha256, digest(readFileSync(input)), 'evidence bound to sealed input');
assert.equal(board.input_sha256, evidence.input_sha256, 'board/evidence input agreement');
assert.deepEqual(data.rows, rows, 'dashboard/board row agreement');
assert.deepEqual(data.universe, universe.protocols, 'dashboard/universe agreement');
for (const method of ['leave_one_out', 'walk_forward']) {
  assert.deepEqual(evidence.validation[method].metrics, board.model.validation[method].metrics, 'dossier/board measured error agreement');
  assert.deepEqual(evidence.validation[method].baseline_metrics, board.model.validation[method].baseline_metrics, 'dossier/board baseline agreement');
}
assert.deepEqual(evidence.comparison, board.model.comparison, 'all comparison metrics visible in dossier');
assert.equal(evidence.comparison.methods.length, 7);
assert.equal(evidence.comparison.selected, 'log-tvl-ols');
assert.deepEqual(evidence.interval_calibration, board.model.interval_calibration);
assert.deepEqual(evidence.launch_proxy, board.model.launch_proxy);
assert.equal(new Set(evidence.launch_proxy.groups.flatMap(g => g.slugs)).size, 198);
for (const row of rows) {
  const g = evidence.launch_proxy.groups.find(g => g.slugs.includes(row.slug));
  assert.equal(g.probability, row.token_launch_probability);
  assert.equal(row.token_launch_probability, row.launch_probability_basis.observed_token_records / row.launch_probability_basis.reference_records);
  assert.ok(row.low_usd <= row.implied_value_usd && row.high_usd >= row.implied_value_usd);
}
assert.equal(evidence.economics.verdict_count, rows.length, 'all 198 cost verdicts published');
assert.ok(rows.every(r => r.economics.reward_usd === null && r.economics.net_reward_usd_per_hour === null && !r.budget.executable), 'unknown rewards and unverified access');
const all = files(output);
const dashboard = all.filter(f => f.path.startsWith('dashboard/'));
assert.ok(dashboard.some(f => f.path === 'dashboard/index.html') && dashboard.some(f => f.path.endsWith('.css')) && dashboard.some(f => f.path.endsWith('.js')), 'required dashboard files');
assert.ok(dashboard.length <= 400 && dashboard.reduce((n, f) => n + f.size, 0) <= 4_194_304, 'dashboard caps');
for (const f of dashboard) {
  const text = readFileSync(join(output, f.path), 'utf8');
  if (/\.css$/.test(f.path)) assert.ok(!/https?:\/\//i.test(text.replace(/\/\*[\s\S]*?\*\//g, '')), `network CSS ${f.path}`);
  if (/\.html$/.test(f.path)) {
    const html = text.replace(/<!--[\s\S]*?-->/g, '');
    for (const tag of html.match(/<[^>]+>/g) ?? []) for (const attr of tag.matchAll(/[\w:-]+\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) assert.ok(!/https?:\/\//i.test(attr[1] ?? attr[2] ?? attr[3]), `network HTML ${f.path}`);
    for (const style of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) assert.ok(!/https?:\/\//i.test(style[1]), 'network inline CSS');
  }
  if (/\.(?:js|mjs|html)$/.test(f.path)) for (const imp of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["']([^"']+)["']/g)) assert.ok(!/https?:\/\//i.test(imp[1]), `network import ${f.path}`);
}
const shots = all.filter(f => f.path.startsWith('screenshots/'));
assert.ok(shots.length >= 3 && shots.length <= 4, 'screenshot count');
const images = shots.map(f => {
  const b = readFileSync(join(output, f.path));
  assert.ok(b.length <= 524_288 && b.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])), 'PNG size/signature');
  assert.equal(b.subarray(-8, -4).toString(), 'IEND', 'complete PNG');
  const width = b.readUInt32BE(16), height = b.readUInt32BE(20);
  assert.ok(Math.max(width, height) <= 1440 && Math.min(width, height) >= 800, 'screenshot dimensions');
  return { ...f, width, height };
});
const dossier = readFileSync(join(output, 'dossier.json'));
assert.ok(dossier.length <= 1_572_864, 'competition dossier cap');
assert.ok(dossier.equals(Buffer.from(buildDossier(output, { text_max_bytes: 65_536, screenshots: { max: 4, max_bytes: 524_288 }, dashboard: { max_files: 400, max_bytes: 4_194_304 } }))), 'exact dossier bytes');
const doc = JSON.parse(dossier.toString());
assert.ok(doc.text.includes(evidenceSource.trim()), 'actual measured numbers are in dossier text');
assert.ok(Buffer.byteLength(doc.text) <= 65_536 && !/\[Cut at \d+ bytes:/.test(doc.text), 'complete source visible to judge');
assert.ok(all.length <= 1000 && all.reduce((n, f) => n + f.size, 0) <= 64 * 1024 * 1024, 'global output cap');
process.stdout.write(JSON.stringify({ pass: true, kind: 'local-published-constraints-not-official-score', rows: rows.length, validation: evidence.validation, cost_verdict_count: evidence.economics.verdict_count, coverage: universe.summary, dashboard_bytes: dashboard.reduce((n, f) => n + f.size, 0), dossier_bytes: dossier.length, dossier_text_bytes: Buffer.byteLength(doc.text), images, files: all }, null, 2) + '\n');
