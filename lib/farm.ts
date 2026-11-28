import type { Protocol, Classification } from './snapshot.ts';

export interface PlanStep { title: string; action: string; cost: string; time: string; risk: string; }
function costVerdict(budget: { capital_usd: number; fee_limit_usd: number; period_days: number }, observe: boolean) {
  // Planning assumptions, not observed prices or a forecast of rewards.
  // Trial: verify 20–30 + entry 20–30 + five fee checks × 5 + reviews 4 × 10 + exit 15–20.
  // Research: verify 20–30 + access research 15–20 + reviews 4 × 10; final decision is in review.
  const active_minutes = observe ? { min: 75, max: 90 } : { min: 120, max: 145 };
  const hourly = 20, apr = 0.05;
  const opportunity = budget.capital_usd * apr * budget.period_days / 365;
  const cash = budget.fee_limit_usd + opportunity;
  const costPerHour = { min: cash / (active_minutes.max / 60), max: cash / (active_minutes.min / 60) };
  const breakEven = { min: cash + hourly * active_minutes.min / 60, max: cash + hourly * active_minutes.max / 60 };
  const verdict = `Reward unknown: defer transactions. Fees + capital cost $${costPerHour.min.toFixed(2)}–$${costPerHour.max.toFixed(2)}/hour; including assumed $20/hour time, break-even reward $${breakEven.min.toFixed(2)}–$${breakEven.max.toFixed(2)} over 28 days. Verify terms before any trial.`;
  return {
    active_minutes, assumed_hourly_rate_usd: hourly, assumed_capital_apr: apr,
    fee_ceiling_usd: budget.fee_limit_usd, capital_opportunity_cost_usd: opportunity,
    cost_before_labor_usd: cash, cost_before_labor_usd_per_hour: costPerHour,
    all_in_cost_usd_per_hour: { min: costPerHour.min + hourly, max: costPerHour.max + hourly },
    break_even_reward_usd: breakEven, reward_usd: null, net_reward_usd_per_hour: null,
    verdict_code: 'defer-unverified-reward', verdict,
    assumptions: '28-day planning scenario; active time only, withdrawal waiting excluded. Fee ceiling is not a live quote. Principal is reusable and entirely at risk, not counted as a fee. Capital APR 5% and labor $20/hour are assumptions; losses, taxes and verified asset yield are unmodeled.',
  };
}
function finishPlan(plan: PlanStep[], budget: { capital_usd: number; fee_limit_usd: number; period_days: number; executable: boolean }, observe: boolean) {
  const economics = costVerdict(budget, observe);
  return { plan, budget, economics, farm_steps: [...plan.map(s => `${s.title}: ${s.action} Cost: ${s.cost}. Time: ${s.time}. Risk: ${s.risk}`), `Cost verdict: ${economics.verdict}`] };
}
export function farmPlan(p: Protocol, classification: Classification) {
  const chain = p.chains.includes('Base') ? 'Base' : p.chains.includes('Arbitrum') ? 'Arbitrum' : [...p.chains].sort()[0] ?? 'an independently verified supported chain';
  const observe = classification.eligibility !== 'conditional';
  // A category can suggest a workflow, but this frozen snapshot cannot verify access.
  const budget = { capital_usd: 100, fee_limit_usd: 15, period_days: 28, executable: false };
  const first: PlanStep = {
    title: 'Verify the opportunity',
    action: `Find ${p.name}'s official documentation independently. Confirm access on ${chain}, token status, audits and any published incentive terms; the snapshot verifies none of these.`,
    cost: '$0; no wallet connection', time: '20–30 minutes before starting', risk: 'Stop if official domains, contracts or incentive terms cannot be authenticated.',
  };
  if (observe) {
    const plan: PlanStep[] = [first, {
      title: 'Check whether access exists', action: `For this ${p.category ?? 'uncategorized'} record, identify who can participate, any eligibility restrictions and whether a public onchain product exists. Do not assume a farm from TVL.`,
      cost: '$0; no deposit', time: '15–20 minutes', risk: classification.eligibility_reason,
    }, {
      title: 'Keep an evidence log', action: 'Record the dated official terms and observed changes once a week for four weeks. A missing token field is not an announcement, a point program or a distribution promise.',
      cost: '$0', time: '10 minutes weekly for 28 days', risk: 'Ignore unverifiable token claims and unsolicited wallet signatures.',
    }, {
      title: 'Wait for a verified mechanism', action: 'Set deployable principal to $0 until public participation, withdrawal rules and a real incentive mechanism are verified. Reassess with new evidence; otherwise keep observing.',
      cost: '$0 principal and $0 fees', time: 'Decision after 28 days or a verified announcement', risk: 'No transaction plan or reward estimate is justified by the frozen data alone.',
    }];
    return finishPlan(plan, { ...budget, capital_usd: 0, fee_limit_usd: 0 }, true);
  }
  const lending = p.category === 'Lending';
  const dex = p.category === 'Dexs' || p.category === 'Liquidity Manager';
  const action = lending
    ? `If verified access exists, supply at most $100 of an asset you already hold on ${chain}. Avoid borrowing and leverage; first test a small withdrawal before the full trial.`
    : dex ? `If verified access exists, inspect the pool's depth, fees and withdrawal rules on ${chain}. Trial at most $100 total in assets already held; do not manufacture volume or accept unlimited approvals.`
      : `If verified access exists, inspect the ${p.category} product's underlying assets and exit conditions on ${chain}. Trial no more than $100 of existing assets and test the smallest practical withdrawal first.`;
  const plan: PlanStep[] = [first, {
    title: 'Set a bounded trial', action, cost: '$100 reusable principal maximum, all at risk; no new funding assumed', time: '20–30 minutes, only after verification',
    risk: lending ? 'Smart-contract and asset depeg risk; no borrowing or leverage.' : dex ? 'Impermanent loss, depegs and contract risk; principal can fall.' : 'Contract, strategy and withdrawal-lock risks; principal is not guaranteed.',
  }, {
    title: 'Apply the fee stop', action: `Estimate approval, entry and exit fees on ${chain} before signing. Keep the complete 28-day trial below $15 in fees; if the estimate exceeds the ceiling, skip transactions and observe instead.`,
    cost: '$15 cumulative fee ceiling, not a live gas quote', time: '5 minutes per check; assume 5 checks = 25 minutes total', risk: 'Include the exit cost; assumed budgets are not observed fee data.',
  }, {
    title: 'Review, do not churn', action: 'Review official terms, utilization or liquidity, and the withdrawal route once a week for four weeks. Record actual fees and eligibility evidence; never repeat trades solely to fabricate activity.',
    cost: '$0 review; any maintenance shares the same $15 fee ceiling', time: '10 minutes weekly for 28 days', risk: 'A points program or token allocation is not verified; no reward is promised.',
  }, {
    title: 'Exit and reconcile', action: 'At day 28, or earlier if access terms or risk change, withdraw the test position, inspect outstanding approvals and record net principal and fees. Keep observing rather than adding capital to chase sunk costs.',
    cost: 'Exit fees included in the same $15 ceiling; losses remain possible', time: '15–20 minutes plus any verified withdrawal delay', risk: 'An exit can be delayed or fail; budget is a limit, not guaranteed recoverability.',
  }];
  return finishPlan(plan, budget, false);
}
