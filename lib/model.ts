import { classifyProtocol } from './snapshot.ts';
import type { Snapshot } from './snapshot.ts';
import { farmPlan } from './farm.ts';
import { calibratePeers, valueProtocol } from './valuation.ts';
import { evaluateValuation } from './validation.ts';
export { calibratePeers, valueProtocol } from './valuation.ts';

const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function buildRadar(snapshot: Snapshot) {
  const peers = calibratePeers(snapshot.protocols);
  const watchlist = new Set(snapshot.watchlist);
  const classified = [...snapshot.protocols].sort((a, b) => compare(a.slug, b.slug)).map(p => ({ ...p, ...classifyProtocol(p, watchlist.has(p.slug)) }));
  const rows = classified.filter(p => p.status === 'candidate').map(p => ({ ...p, ...valueProtocol(p, snapshot.as_of, peers), ...farmPlan(p, p), rank: 0 }));
  rows.sort((a, b) => b.implied_value_usd - a.implied_value_usd || compare(a.slug, b.slug));
  rows.forEach((p, i) => { p.rank = i + 1; });
  const ranked = new Map(rows.map(p => [p.slug, p]));
  const universe = classified.map(p => ranked.get(p.slug) ?? p);
  const summary = {
    total: universe.length, raw_pre_token: snapshot.protocols.filter(p => p.gecko_id === null && p.symbol === null).length,
    candidates: rows.length, excluded: classified.filter(p => p.status === 'excluded').length, existing: classified.filter(p => p.status === 'existing').length,
    watchlist: watchlist.size, watchlist_covered: rows.filter(p => p.watchlist).length, early: rows.filter(p => p.tvl_usd < snapshot.floor_usd).length,
  };
  return {
    as_of: snapshot.as_of, source: snapshot.source, floor_usd: snapshot.floor_usd, summary,
    model: {
      version: 'peer-cap-v2', validation: evaluateValuation(snapshot.protocols, snapshot.as_of), global_peer_multiple: peers.global, peer_count: peers.count,
      formula: 'TVL × peer mcap/TVL median × exp(0.35 × ln(1 + bounded 7d change / 100)) × tracking maturity × data adjustment',
      assumptions: [
        'Hypothetical circulating market-cap proxy conditional on a launch; not FDV, a token forecast or personal airdrop value.',
        'Peers with positive observed market cap are deduplicated by token; use the largest-TVL record per token, excluding CEX. Each mcap/TVL ratio is bounded to 0.05–8.',
        'Use a same-category median with at least 5 peers; otherwise use the global median. Shared issuers and product mix can still bias comparisons.',
        'Seven-day TVL change is bounded to -60%–120%; missing change uses 0% and a 0.9 data adjustment.',
        'Tracking maturity is 0.65 + 0.35 × min(tracking days, 1095) / 1095; unknown age uses 0.75 and another 0.9 data adjustment. Tracking date is not founding date.',
        'Scenario bands are assumed ±35% for sufficiently observed category cohorts and ±55% otherwise; they are not statistical confidence intervals.',
        'Holdout validation uses fixed v1 coefficients and raw observed caps, with a global-median-times-TVL baseline; a listing-date walk-forward on a single snapshot is not historical forecasting evidence.',
        'No launch, points, user allocation, fees, audits or public access are verified. Farm budgets and time estimates are planning assumptions, not live quotes.',
        'Missing parentProtocol prevents complete independence screening; every source record remains visible with its classification reason.',
      ],
    }, rows, universe,
  };
}
