// Local research only; same frozen data and holdouts as v2, no dependencies or network.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parseSnapshot } from '../lib/snapshot.ts';
import { compareEstimators } from '../lib/comparison.ts';
const bytes = readFileSync(new URL('../kit/input/snapshot.json', import.meta.url));
const snapshot = parseSnapshot(bytes.toString());
const comparison = compareEstimators(snapshot.protocols, snapshot.as_of);
const results = comparison.results, selection = comparison.selected;
const report = { input_sha256: createHash('sha256').update(bytes).digest('hex'), ...comparison };
writeFileSync(new URL('../verification/experiments-v3.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
console.table(results.map(r => ({ id: r.id, LOO_APE: r.validation.leave_one_out.metrics.median_ape_pct, LOO_factor: r.validation.leave_one_out.metrics.median_factor_error,
  LOO_2x: r.validation.leave_one_out.metrics.within_2x_pct, WF_APE: r.validation.walk_forward.metrics.median_ape_pct, WF_factor: r.validation.walk_forward.metrics.median_factor_error, WF_2x: r.validation.walk_forward.metrics.within_2x_pct })));
console.log('Selection:', selection);
