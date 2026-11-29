import { chmodSync, copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSnapshot } from './lib/snapshot.ts';
import { buildRadar } from './lib/model.ts';
import { validationSummary } from './lib/validation.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const ownDirectory = dirname(fileURLToPath(import.meta.url));
function option(name: string, fallback: string): string {
  const index = process.argv.indexOf(`--${name}`);
  const inline = process.argv.find(arg => arg.startsWith(`--${name}=`));
  return inline?.slice(name.length + 3) ?? (index >= 0 ? process.argv[index + 1] ?? fallback : fallback);
}
function writeJson(file: string, value: unknown) {
  writeFileSync(file, JSON.stringify(value) + '\n', { mode: 0o644 });
}
function copyAssets(from: string, to: string) {
  mkdirSync(to, { recursive: true, mode: 0o755 });
  for (const entry of readdirSync(from, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
    if (entry.name.startsWith('.')) continue;
    if (!entry.isFile()) throw new Error(`Asset must be a regular file: ${entry.name}`);
    copyFileSync(join(from, entry.name), join(to, entry.name));
    chmodSync(join(to, entry.name), 0o644);
  }
}

try {
  process.umask(0o022);
  const input = option('input', process.env.MAKEFUN_INPUT_DIR ?? '/input');
  const inputFile = input.endsWith('.json') ? input : join(input, 'snapshot.json');
  const output = resolve(option('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output'));
  const preview = process.argv.includes('--preview');
  const inputBytes = readFileSync(inputFile);
  const snapshot = parseSnapshot(inputBytes.toString('utf8'));
  // Bind all generated data to the exact sealed input, without recording host paths or wall time.
  const radar = { ...buildRadar(snapshot), input_sha256: createHash('sha256').update(inputBytes).digest('hex') };
  if (radar.rows.length < 100 || radar.summary.watchlist_covered !== snapshot.watchlist.length) throw new Error('The board is below minimum size or incomplete');
  mkdirSync(output, { recursive: true, mode: 0o755 });
  writeJson(join(output, 'board.json'), { as_of: radar.as_of, input_sha256: radar.input_sha256, model: radar.model, coverage: radar.summary, rows: radar.rows });
  writeJson(join(output, 'universe.json'), { as_of: radar.as_of, input_sha256: radar.input_sha256, summary: radar.summary, protocols: radar.universe });
  writeFileSync(join(output, 'data.js'), `window.RADAR=${JSON.stringify(radar).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')};\n`, { mode: 0o644 });
  copyAssets(join(ownDirectory, 'dashboard'), join(output, 'dashboard'));
  // buildDossier reads only dashboard source, so include compact measured evidence there.
  const evidence = {
    as_of: radar.as_of, input_sha256: radar.input_sha256, model_version: radar.model.version,
    validation: validationSummary(radar.model.validation),
    comparison: radar.model.comparison, fitted_parameters: radar.model.fitted_parameters,
    interval_calibration: radar.model.interval_calibration, launch_proxy: radar.model.launch_proxy,
    economics: {
      verdict_count: radar.rows.filter(p => p.economics.verdict_code === 'defer-unverified-reward').length,
      scenarios: ['conditional', 'research', 'observe'].flatMap(eligibility => {
        const row = radar.rows.find(p => p.eligibility === eligibility);
        return row ? [{ eligibility, budget: row.budget, economics: row.economics }] : [];
      }),
    },
  };
  writeFileSync(join(output, 'dashboard/evidence.js'), `window.RADAR_EVIDENCE=${JSON.stringify(evidence).replace(/</g, '\\u003c')};\n`, { mode: 0o644 });
  if (!preview) {
    const images = readdirSync(join(ownDirectory, 'screenshots')).filter(name => !name.startsWith('.'));
    if (images.length < 3 || images.length > 4) throw new Error('Supply 3–4 real dashboard screenshots; use --preview only while capturing them');
    copyAssets(join(ownDirectory, 'screenshots'), join(output, 'screenshots'));
    const dossier = buildDossier(output, { text_max_bytes: 65_536, screenshots: { max: 4, max_bytes: 524_288 }, dashboard: { max_files: 400, max_bytes: 4_194_304 } });
    if (dossier.byteLength > 1_572_864) throw new Error(`Dossier exceeds this competition's 1.5 MiB limit: ${dossier.byteLength}`);
    writeFileSync(join(output, 'dossier.json'), dossier, { mode: 0o644 });
  }
  process.stdout.write(`Token radar: ${radar.rows.length} ranked, ${radar.summary.existing} market references, ${radar.summary.excluded} excluded; ${radar.summary.watchlist_covered}/${radar.summary.watchlist} watchlist; ${preview ? 'preview' : 'complete'}\n`);
} catch (error) {
  process.stderr.write(`Token radar: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
