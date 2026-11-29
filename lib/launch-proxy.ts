import type { Protocol } from './snapshot.ts';
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const marked = (p: Protocol) => p.gecko_id !== null || p.symbol !== null || p.mcap_usd !== null;
export function estimateLaunchProxy(target: Protocol, protocols: Protocol[]) {
  const others = protocols.filter(p => p.slug !== target.slug);
  const category = others.filter(p => p.category === target.category);
  const useCategory = target.category !== null && category.length >= 20;
  const pool = useCategory ? category : others;
  const k = pool.filter(marked).length;
  return { token_launch_probability: pool.length ? k / pool.length : null,
    launch_probability_basis: { scope: useCategory ? 'category' as const : 'global' as const,
      category: useCategory ? target.category : null, observed_token_records: k, reference_records: pool.length } };
}
export function summarizeLaunchProxies(rows: (Protocol & ReturnType<typeof estimateLaunchProxy>)[]) {
  const groups = new Map<string, { scope: 'category' | 'global'; category: string | null; observed_token_records: number; reference_records: number; probability: number | null; slugs: string[] }>();
  for (const row of [...rows].sort((a, b) => compare(a.slug, b.slug))) {
    const b = row.launch_probability_basis, key = JSON.stringify(b);
    if (!groups.has(key)) groups.set(key, { ...b, probability: row.token_launch_probability, slugs: [] });
    groups.get(key)!.slugs.push(row.slug);
  }
  const values = rows.map(p => p.token_launch_probability).filter((n): n is number => n !== null).sort((a, b) => a - b);
  const n = values.length, mid = Math.floor(n / 2), pct = (v: number) => Math.round(v * 1e8) / 1e6;
  return {
    method: 'record-token-marker-prevalence', minimum_category_peers: 20,
    definition: 'Exclude target. k=records with gecko_id/symbol/mcap non-null; n=other category records if >=20, else all other records. Raw k/n, no smoothing; includes products/versions.',
    caveat: 'Snapshot peer base-rate proxy, not a prediction of a future token launch; no time horizon. Missing markers are not confirmed non-launches. Shared issuers/products and selection bias remain; never multiply cap by this rate or rank on it.',
    distribution: { n, unavailable: rows.length - n,
      min_pct: n ? pct(values[0]!) : null, median_pct: n ? pct(n % 2 ? values[mid]! : (values[mid - 1]! + values[mid]!) / 2) : null,
      max_pct: n ? pct(values[n - 1]!) : null, mean_pct: n ? pct(values.reduce((a, b) => a + b, 0) / n) : null,
      category_candidates: rows.filter(p => p.launch_probability_basis.scope === 'category').length,
      global_candidates: rows.filter(p => p.launch_probability_basis.scope === 'global').length,
      bins: [0, 20, 40, 60, 80].map(low => ({ low_pct: low, high_pct: low + 20,
        n: values.filter(v => v >= low / 100 && (low === 80 ? v <= 1 : v < (low + 20) / 100)).length })),
    }, groups: [...groups.values()],
  };
}
