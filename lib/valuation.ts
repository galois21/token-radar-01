import type { Protocol } from './snapshot.ts';

const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const median = (values: number[]) => {
  const a = [...values].sort((x, y) => x - y);
  if (a.length === 0) return 0.5;
  const mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid]! : (a[mid - 1]! + a[mid]!) / 2;
};
export function selectPeers(protocols: Protocol[]) {
  // Select the largest-TVL record per token deterministically; versions are not independent peers.
  const tokens = new Map<string, Protocol>();
  for (const p of [...protocols].sort((a, b) => b.tvl_usd - a.tvl_usd || compare(a.slug, b.slug))) {
    if (p.mcap_usd === null || p.mcap_usd <= 0 || p.tvl_usd <= 0 || p.category === 'CEX') continue;
    const token = p.gecko_id ?? p.symbol?.toLowerCase();
    if (token && !tokens.has(token)) tokens.set(token, p);
  }
  return [...tokens.values()].sort((a, b) => compare(a.slug, b.slug));
}
export function calibratePeers(protocols: Protocol[]) {
  const selected = selectPeers(protocols);
  const ratios = selected.map(p => clamp(p.mcap_usd! / p.tvl_usd, 0.05, 8));
  const categories: Record<string, { multiple: number; n: number }> = {};
  for (const category of [...new Set(selected.map(p => p.category ?? 'Uncategorized'))].sort(compare)) {
    const group = selected.filter(p => (p.category ?? 'Uncategorized') === category);
    categories[category] = { multiple: median(group.map(p => clamp(p.mcap_usd! / p.tvl_usd, 0.05, 8))), n: group.length };
  }
  return { count: selected.length, global: median(ratios), categories, observations: selected.map(p => ({ slug: p.slug, token: p.gecko_id ?? p.symbol, ratio: clamp(p.mcap_usd! / p.tvl_usd, 0.05, 8) })) };
}
export function valueProtocol(p: Protocol, asOf: string, peers: ReturnType<typeof calibratePeers>) {
  const elapsed = p.listed_at === null ? NaN : Date.parse(`${asOf}T00:00:00Z`) - Date.parse(`${p.listed_at}T00:00:00Z`);
  const age = Number.isFinite(elapsed) ? Math.max(0, Math.floor(elapsed / 86_400_000)) : null;
  const cohort = peers.categories[p.category ?? 'Uncategorized'];
  const sameCategory = cohort !== undefined && cohort.n >= 5;
  const multiple = sameCategory ? cohort.multiple : peers.global;
  const growth = clamp(p.change_7d ?? 0, -60, 120);
  const trend = Math.exp(0.35 * Math.log(1 + growth / 100));
  const maturity = age === null ? 0.75 : 0.65 + 0.35 * Math.min(age, 1095) / 1095;
  const quality = (p.change_7d === null ? 0.9 : 1) * (age === null ? 0.9 : 1);
  const implied = clamp(Math.round(p.tvl_usd * multiple * trend * maturity * quality), 1, 1e14);
  const confidence = sameCategory && age !== null && p.change_7d !== null ? 'medium' : 'low';
  const spread = confidence === 'medium' ? 0.35 : 0.55;
  return {
    implied_value_usd: implied, low_usd: Math.max(1, Math.round(implied * (1 - spread))), high_usd: Math.min(1e14, Math.round(implied * (1 + spread))),
    valuation: { peer_multiple: multiple, peer_n: sameCategory ? cohort.n : peers.count, peer_scope: sameCategory ? `${p.category} peers` : 'global peers', growth_multiplier: trend, maturity_multiplier: maturity, data_multiplier: quality, age_days: age, clamped_growth: growth, confidence },
  };
}
