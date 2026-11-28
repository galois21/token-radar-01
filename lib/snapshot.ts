export interface Protocol {
  slug: string; name: string; category: string | null; chains: string[];
  tvl_usd: number; change_7d: number | null; mcap_usd: number | null;
  listed_at: string | null; gecko_id: string | null; symbol: string | null;
}
export interface Snapshot {
  as_of: string; source: string; floor_usd: number; protocols: Protocol[]; watchlist: string[];
}
export interface Classification {
  status: 'candidate' | 'existing' | 'excluded'; reason: string; watchlist: boolean;
  eligibility: 'research' | 'conditional' | 'observe'; eligibility_reason: string;
}
const productCategories = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
const conditionalCategories = new Set(['Lending', 'Dexs', 'Yield', 'Yield Aggregator', 'Liquidity Manager', 'Farm', 'Restaking', 'Collateral Markets']);
const observeCategories = new Set(['Payments', 'CDP', 'RWA', 'Risk Curators', 'Onchain Capital Allocator', 'Chain', 'Stablecoin Issuer', 'Decentralized AI', 'AI Agents', 'Reserve Currency', 'CDP Manager', 'Uncollateralized Lending']);

export function classifyProtocol(p: Protocol, watchlist: boolean): Classification {
  const eligibility = observeCategories.has(p.category ?? '') ? 'observe' : conditionalCategories.has(p.category ?? '') ? 'conditional' : 'research';
  const eligibility_reason = eligibility === 'observe'
    ? 'Public access, a farm mechanism and incentive terms cannot be verified from this snapshot; observation only.'
    : eligibility === 'conditional'
      ? 'A category-based workflow is possible only after independently verifying official access, contracts and current terms.'
      : 'The category alone does not establish an executable farm; finish the research checklist before any transaction.';
  if (p.gecko_id !== null || p.symbol !== null || p.mcap_usd !== null) {
    return { status: 'existing', reason: 'A token identifier or market-cap record is present; retained as a market reference, outside the pre-token ranking.', watchlist, eligibility: 'observe', eligibility_reason: 'An existing token record is not evidence of a future airdrop.' };
  }
  const reason = productCategories.has(p.category ?? '') ? `Category ${p.category} is a product, bridge or exchange excluded by the published screening rule.`
    : /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/.test(p.name) ? 'The name ends with a version marker; a pool or version is not assumed to be an independent future token.'
      : /\b(wrapped|staked|staking)\b/i.test(p.name) ? 'The name identifies a wrapped or staking product; missing identifiers do not establish a new token.'
        : /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)/i.test(p.name) ? 'The name begins with an exchange brand; this product is outside the independent-protocol screen.' : null;
  if (reason !== null && !watchlist) return { status: 'excluded', reason, watchlist, eligibility: 'observe', eligibility_reason: 'Kept in the exclusion ledger rather than presented as a farm opportunity.' };
  return {
    status: 'candidate', watchlist, eligibility, eligibility_reason,
    reason: watchlist ? 'Official watchlist member, retained for full coverage. The frozen record has no token identifiers; a token launch is unverified.'
      : 'No token identifiers and no visible product/version exclusion. Parent-protocol data is absent, so independence remains unverified.',
  };
}

export function parseSnapshot(text: string): Snapshot {
  const s = JSON.parse(text);
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s.as_of) || !Number.isFinite(Date.parse(`${s.as_of}T00:00:00Z`)) || typeof s.source !== 'string' || !Number.isSafeInteger(s.floor_usd) || s.floor_usd <= 0 || !Array.isArray(s.protocols) || !Array.isArray(s.watchlist)) throw new Error('Invalid snapshot header');
  const slugs = new Set<string>();
  for (const p of s.protocols) {
    if (!p || typeof p.slug !== 'string' || !/^[^\s/]{1,128}$/.test(p.slug) || typeof p.name !== 'string' || !p.name.trim()) throw new Error('Invalid protocol identity');
    if (slugs.has(p.slug)) throw new Error(`duplicate protocol: ${p.slug}`);
    slugs.add(p.slug);
    if (!Number.isSafeInteger(p.tvl_usd) || p.tvl_usd < 0 || !Array.isArray(p.chains) || p.chains.some(c => typeof c !== 'string')) throw new Error(`Invalid protocol amounts/chains: ${p.slug}`);
    for (const k of ['change_7d', 'mcap_usd']) if (p[k] !== null && (typeof p[k] !== 'number' || !Number.isFinite(p[k]))) throw new Error(`Invalid ${k}: ${p.slug}`);
    for (const k of ['category', 'listed_at', 'gecko_id', 'symbol']) if (p[k] !== null && typeof p[k] !== 'string') throw new Error(`Invalid ${k}: ${p.slug}`);
  }
  if (new Set(s.watchlist).size !== s.watchlist.length || s.watchlist.some(slug => !slugs.has(slug))) throw new Error('Invalid watchlist: duplicate or unknown slug');
  return s;
}
