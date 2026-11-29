(function () {
  'use strict';
  const data = window.RADAR;
  const evidence = window.RADAR_EVIDENCE;
  if (!data || !Array.isArray(data.rows) || !Array.isArray(data.universe)) {
    document.querySelector('#view-description').textContent = 'The snapshot data is missing. Generate the output with main.ts, then open its dashboard.';
    return;
  }
  const $ = s => document.querySelector(s);
  const escape = v => String(v == null ? 'Unknown' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const usd = n => n == null || !Number.isFinite(n) ? 'Unknown' : Math.abs(n) >= 1e9 ? '$' + (n / 1e9).toFixed(2) + 'b' : Math.abs(n) >= 1e6 ? '$' + (n / 1e6).toFixed(1) + 'm' : Math.abs(n) >= 1e3 ? '$' + (n / 1e3).toFixed(0) + 'k' : '$' + Math.round(n).toLocaleString('en-US');
  const fullUsd = n => n == null ? 'Unknown' : '$' + Math.round(n).toLocaleString('en-US');
  const dollars = n => '$' + n.toFixed(2);
  const range = r => dollars(r.min) + '–' + dollars(r.max);
  const pct = n => n == null ? 'Unknown' : (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  const access = { conditional: 'Verify & trial', research: 'Research first', observe: 'Observe only' };
  const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  const state = { view: 'candidate', query: '', category: '', chain: '', early: false, watchlist: false, sort: 'rank', direction: 1, page: 0 };
  const pageSize = 7;
  const index = new Map(data.universe.map(p => [p.slug, p]));
  let previousFocus = null;
  const views = {
    candidate: { title: 'Before the ticker.', label: 'Candidates', description: 'A ranked field of protocols with no token in the record. Value the possibility, verify the opportunity.' },
    existing: { title: 'The market already has a price.', label: 'Market references', description: '416 records carry a token identifier or market-cap observation. They are kept outside the pre-token ranking.' },
    excluded: { title: 'An exclusion is evidence, too.', label: 'Excluded products', description: 'Missing token fields can belong to wrappers, bridges, exchanges or protocol versions. Every exclusion stays inspectable.' },
    model: { title: 'A model you can inspect.', label: 'Model & coverage', description: 'One frozen snapshot. Explicit assumptions. All protocols accounted for, including those that do not belong in the ranking.' }
  };

  const validation = evidence.validation;
  const loo = validation.leave_one_out, forward = validation.walk_forward;
  const calibration = evidence.interval_calibration, launch = evidence.launch_proxy;
  $('#validation-brief').innerHTML = '<div><strong>Held-out valuation error</strong><span>LOO ' + loo.metrics.median_factor_error.toFixed(2) + '× · n=' + loo.metrics.n + '</span><span>Walk-forward ' + forward.metrics.median_factor_error.toFixed(2) + '× · n=' + forward.metrics.n + '</span></div><small>Exploratory · beats baseline · reused holdouts for model selection · single snapshot, not a historical backtest</small><small>Empirical ranges ÷/× ' + calibration.factor.toFixed(2) + ' · coverage LOO ' + calibration.splits.leave_one_out.after.coverage_pct.toFixed(2) + '% / WF ' + calibration.splits.walk_forward.after.coverage_pct.toFixed(2) + '% on calibration residuals · not confidence intervals. Launch proxy = peer marker rate, not a forecast.</small>';
  $('#nav-candidate').textContent = data.summary.candidates;
  $('#nav-existing').textContent = data.summary.existing;
  $('#nav-excluded').textContent = data.summary.excluded;
  $('#metric-candidates').textContent = data.summary.candidates;
  $('#metric-watchlist').textContent = data.summary.watchlist_covered + ' / ' + data.summary.watchlist;
  $('#metric-early').textContent = data.summary.early;
  $('#metric-total').textContent = data.summary.total + ' / ' + data.summary.total;
  $('#snapshot-date').textContent = $('#sidebar-date').textContent = data.as_of;
  ['candidate', 'existing', 'excluded'].forEach(s => { $('#bar-' + s).style.width = 100 * (s === 'candidate' ? data.summary.candidates : data.summary[s]) / data.summary.total + '%'; });
  const categories = [...new Set(data.universe.map(p => p.category).filter(Boolean))].sort(compare);
  const chains = [...new Set(data.universe.flatMap(p => p.chains))].sort(compare);
  for (const category of categories) $('#category').insertAdjacentHTML('beforeend', '<option value="' + escape(category) + '">' + escape(category) + '</option>');
  for (const chain of chains) $('#chain').insertAdjacentHTML('beforeend', '<option value="' + escape(chain) + '">' + escape(chain) + '</option>');

  function filteredRows() {
    let rows = (state.view === 'candidate' ? data.rows : data.universe.filter(p => p.status === state.view)).filter(p => {
      return (!state.query || [p.name, p.slug, p.symbol || ''].join(' ').toLowerCase().includes(state.query)) &&
        (!state.category || p.category === state.category) && (!state.chain || p.chains.includes(state.chain)) &&
        (!state.early || p.tvl_usd < data.floor_usd) && (!state.watchlist || p.watchlist);
    });
    return rows.sort((a, b) => {
      const field = state.sort === 'implied_value_usd' && state.view !== 'candidate' ? 'mcap_usd' : state.sort;
      const x = a[field], y = b[field];
      if (x == null && y != null) return 1;
      if (y == null && x != null) return -1;
      return (typeof x === 'number' ? (x - y) : compare(String(x || '').toLowerCase(), String(y || '').toLowerCase())) * state.direction || compare(a.slug, b.slug);
    });
  }

  function render() {
    const rows = filteredRows(), pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
    state.page = Math.min(state.page, pageCount - 1);
    const start = state.page * pageSize;
    $('#results').innerHTML = '<strong>' + rows.length + '</strong> ' + (state.view === 'candidate' ? rows.length === 1 ? 'candidate' : 'candidates' : rows.length === 1 ? 'record' : 'records') + ' in this view';
    const chips = [state.category, state.chain, state.early ? 'TVL < $50m' : '', state.watchlist ? 'Watchlist only' : ''].filter(Boolean);
    $('#active-filters').innerHTML = chips.map(s => '<span class="filter-chip">' + escape(s) + '</span>').join('');
    $('#clear-filters').disabled = !chips.length && !state.query;
    $('#value-heading').textContent = state.view === 'candidate' ? 'Implied cap' : 'Observed cap';
    $('#table-body').innerHTML = rows.slice(start, start + pageSize).map(p => {
      const candidate = p.status === 'candidate';
      const value = candidate ? p.implied_value_usd : p.mcap_usd;
      const subvalue = candidate ? usd(p.low_usd) + ' – ' + usd(p.high_usd) + ' empirical' : value == null ? 'Not in snapshot' : 'Recorded market cap';
      const nameMeta = [p.chains.slice(0, 2).join(', ') + (p.chains.length > 2 ? ' +' + (p.chains.length - 2) : ''), p.watchlist ? '<span class="watch-tag">Watchlist</span>' : candidate && p.tvl_usd < data.floor_usd ? '<span class="early-tag">Early</span>' : ''];
      return '<tr data-slug="' + escape(p.slug) + '"><td class="rank-cell">' + (candidate ? String(p.rank).padStart(2, '0') : '—') + '</td>' +
        '<td><button class="name-button" data-open="' + escape(p.slug) + '">' + escape(p.name) + '</button><div class="name-meta"><span>' + escape(nameMeta[0]) + '</span>' + nameMeta[1] + '</div></td>' +
        '<td class="category-cell">' + escape(p.category) + '</td><td class="numeric"><span class="cell-primary">' + usd(p.tvl_usd) + '</span></td>' +
        '<td class="numeric ' + (p.change_7d == null ? 'unknown' : p.change_7d >= 0 ? 'positive' : 'negative') + '">' + pct(p.change_7d) + '</td>' +
        '<td class="numeric"><span class="cell-primary ' + (candidate ? 'value-main' : '') + '" title="' + escape(fullUsd(value)) + '">' + usd(value) + '</span><span class="cell-secondary">' + subvalue + '</span></td>' +
        '<td class="numeric probability-cell" title="Snapshot peer marker rate; no time horizon, not a prediction">' + (candidate ? (100 * p.token_launch_probability).toFixed(1) + '%' : '—') + '</td>' +
        '<td><span class="access-tag ' + p.eligibility + '">' + (candidate ? access[p.eligibility] : p.status === 'excluded' ? 'Excluded' : 'Reference') + '</span></td>' +
        '<td><button class="row-open" data-open="' + escape(p.slug) + '" aria-label="Open ' + escape(p.name) + ' detail">↗</button></td></tr>';
    }).join('');
    $('#empty-state').hidden = rows.length !== 0;
    $('#protocol-table').hidden = rows.length === 0;
    $('#page-label').textContent = rows.length ? (start + 1) + '–' + Math.min(start + pageSize, rows.length) + ' of ' + rows.length + '  /  Page ' + (state.page + 1) + ' of ' + pageCount : '0 records';
    $('#previous').disabled = state.page === 0;
    $('#next').disabled = state.page >= pageCount - 1;
    document.querySelectorAll('[data-sort]').forEach(button => {
      const active = button.dataset.sort === state.sort;
      button.closest('th').setAttribute('aria-sort', active ? state.direction === 1 ? 'ascending' : 'descending' : 'none');
      button.lastElementChild.textContent = active ? state.direction === 1 ? '↑' : '↓' : '↕';
    });
  }

  function resetFilters() {
    Object.assign(state, { query: '', category: '', chain: '', early: false, watchlist: false, page: 0 });
    $('#search').value = $('#category').value = $('#chain').value = '';
    $('#early-only').checked = $('#watchlist-only').checked = false;
  }
  function selectView(view) {
    state.view = view; resetFilters();
    state.sort = view === 'candidate' ? 'rank' : 'tvl_usd'; state.direction = view === 'candidate' ? 1 : -1;
    $('#view-title').textContent = views[view].title;
    $('#view-description').textContent = views[view].description;
    $('#breadcrumb').textContent = views[view].label;
    document.querySelectorAll('[data-view]').forEach(button => { const current = button.dataset.view === view; button.classList.toggle('active', current); if (current) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current'); });
    $('#research-panel').hidden = view === 'model'; $('#model-panel').hidden = view !== 'model';
    $('#method-button').hidden = view === 'model';
    $('#early-only').disabled = $('#watchlist-only').disabled = view !== 'candidate';
    if (view === 'model') renderModel(); else render();
  }
  function renderModel() {
    $('#model-panel').innerHTML = '<div class="model-lead"><div><h2>A circulating-cap scenario, not a token promise.</h2><p>' + data.model.peer_count + ' token peers fit <strong>ln(cap) = ' + data.model.fitted_parameters.coefficients[0].toFixed(6) + ' + ' + data.model.fitted_parameters.coefficients[1].toFixed(6) + ' × ln(TVL)</strong>. Log TVL OLS is selected from seven methods using the same fixed holdouts.</p><p>Missing token fields do not verify a launch or public access. Ranked protocols can remain observation-only.</p></div><div class="model-formula">exp(intercept<br>+ slope × ln(TVL))<br>Log TVL OLS</div></div>' +
      '<div class="ledger-grid"><div><strong>' + data.summary.candidates + '</strong><span>Ranked candidates</span></div><div><strong>' + data.summary.existing + '</strong><span>Market references</span></div><div><strong>' + data.summary.excluded + '</strong><span>Excluded products</span></div></div>' +
      '<section class="validation-details"><h3>Measured holdouts · fold-specific refits</h3><p>Errors use raw observed market caps. Baseline: training global median × TVL. Lower error is better. Selected OLS improves median APE and median factor error in both tests. These reused holdouts also selected the model: there is no independent final test.</p><div class="validation-table-scroll"><table class="validation-table"><thead><tr><th>Holdout</th><th>n</th><th>Median APE</th><th>Median factor</th><th>Within 2×</th><th>Baseline APE / factor</th></tr></thead><tbody>' +
      [['Leave-one-token-out', loo], ['Walk-forward cohorts', forward]].map(([label, r]) => '<tr><td>' + label + '</td><td>' + r.metrics.n + '</td><td>' + r.metrics.median_ape_pct.toFixed(2) + '%</td><td>' + r.metrics.median_factor_error.toFixed(2) + '×</td><td>' + r.metrics.within_2x_pct.toFixed(2) + '%</td><td>' + r.baseline_metrics.median_ape_pct.toFixed(2) + '% / ' + r.baseline_metrics.median_factor_error.toFixed(2) + '×</td></tr>').join('') + '</tbody></table></div><p>Walk-forward: at least ' + forward.min_training_peers + ' strictly earlier token representatives; ' + forward.dated_peer_count + ' dated peers, ' + forward.warmup_count + ' warm-up and ' + forward.excluded_missing_date + ' missing dates. Same-day cohorts stay together.</p><ul>' + validation.limitations.map(s => '<li>' + escape(s) + '</li>').join('') + '</ul></section>' +
      '<section class="interval-method"><h3>Empirical interval calibration</h3><p>' + escape(calibration.quantile) + ' Bounds: point ÷/× <strong>' + calibration.factor.toFixed(6) + '</strong>, rounded outward and clipped to $1–$100 trillion. Nominal width ' + calibration.nominal_width_pct_of_point.toFixed(2) + '% of point, previously 70% or 110%.</p><div class="validation-table-scroll"><table><thead><tr><th>Calibration sample</th><th>Before coverage</th><th>After coverage</th></tr></thead><tbody>' + [['LOO', 'leave_one_out'], ['Walk-forward', 'walk_forward']].map(([label, key]) => { const r = calibration.splits[key]; return '<tr><td>' + label + ' · n=' + r.n + '</td><td>' + r.before.covered + '/' + r.n + ' · ' + r.before.coverage_pct.toFixed(2) + '%</td><td>' + r.after.covered + '/' + r.n + ' · ' + r.after.coverage_pct.toFixed(2) + '%</td></tr>'; }).join('') + '</tbody></table></div><p>' + escape(calibration.caveat) + '</p></section>' +
      '<section class="launch-method"><h3>Launch probability · peer base-rate proxy</h3><p>' + escape(launch.definition) + '</p><p>' + escape(launch.caveat) + '</p><p>' + launch.distribution.category_candidates + ' category / ' + launch.distribution.global_candidates + ' global fallback candidates; min / median / max ' + [launch.distribution.min_pct, launch.distribution.median_pct, launch.distribution.max_pct].map(n => n.toFixed(2) + '%').join(' / ') + '.</p></section>' +
      '<h3>What the model assumes</h3><ol>' + data.model.assumptions.map(s => '<li>' + escape(s) + '</li>').join('') + '</ol>' +
      '<h3>Seven methods · same 119 LOO / 57 walk-forward targets</h3><p>' + escape(evidence.comparison.selection_rule) + '</p><div class="validation-table-scroll"><table class="validation-table"><thead><tr><th>Method</th><th>LOO APE / factor</th><th>WF APE / factor</th><th>Within 2× LOO / WF</th></tr></thead><tbody>' + evidence.comparison.methods.map(m => '<tr><td>' + escape(m.label) + (m.id === evidence.comparison.selected ? ' · SELECTED' : '') + '</td><td>' + m.leave_one_out.median_ape_pct.toFixed(2) + '% / ' + m.leave_one_out.median_factor_error.toFixed(2) + '×</td><td>' + m.walk_forward.median_ape_pct.toFixed(2) + '% / ' + m.walk_forward.median_factor_error.toFixed(2) + '×</td><td>' + m.leave_one_out.within_2x_pct.toFixed(2) + '% / ' + m.walk_forward.within_2x_pct.toFixed(2) + '%</td></tr>').join('') + '</tbody></table></div><p>' + escape(evidence.comparison.caveat) + '</p>' +
      '<h3>The arithmetic</h3><p>Fit ln(cap) on ln(TVL), exponentiate, round and clamp to $1–$100 trillion. Fold fits use training tokens only. Positive slope makes candidate order equivalent to TVL order, subject to rounding ties; no category, growth or age signal.</p>' +
      '<h3>Coverage and actionable evidence</h3><p>All ' + data.summary.total + ' inputs are accounted for. ' + data.summary.raw_pre_token + ' lack token identifiers; screening leaves ' + data.summary.candidates + ' candidates, including all ' + data.summary.watchlist + ' watchlist records. Missing parentProtocol limits independence checks. Trial assumptions: $100 principal, $15 fee stop, 28 days. Research/observe transaction budgets: $0.</p>' +
      '<h3>Cost verdict · ' + evidence.economics.verdict_count + ' candidates defer transactions</h3>' + evidence.economics.scenarios.map(s => '<p><strong>' + escape(access[s.eligibility]) + '</strong>: ' + s.economics.active_minutes.min + '–' + s.economics.active_minutes.max + ' active minutes over ' + s.budget.period_days + ' days; ' + range(s.economics.cost_before_labor_usd_per_hour) + '/hour fees + capital, ' + range(s.economics.all_in_cost_usd_per_hour) + '/hour including assumed ' + dollars(s.economics.assumed_hourly_rate_usd) + '/hour time. Break-even reward ' + range(s.economics.break_even_reward_usd) + '. ' + escape(s.economics.assumptions) + '</p>').join('') + '<p>Rewards and net earnings/hour remain unknown; all time and cost figures are planning assumptions.</p>' +
      '<p class="model-source">' + escape(data.source) + '<br>Model: ' + escape(data.model.version) + '. No live fetches. Empirical ranges are not confidence intervals; launch rates are not predictions.</p>';
  }
  function openDetail(slug) {
    const p = index.get(slug); if (!p) return;
    previousFocus = document.activeElement;
    const candidate = p.status === 'candidate', v = p.valuation;
    const value = candidate ? '<div class="value-block"><div class="value-label">Hypothetical circulating cap</div><div class="value-amount">' + usd(p.implied_value_usd) + '</div><div class="scenario-label">' + usd(p.low_usd) + ' – ' + usd(p.high_usd) + ' empirical range · ' + escape(v.peer_scope) + '</div><p class="value-context">Conditional on a launch. Empirical residual range ÷/× ' + v.interval_factor.toFixed(2) + '; not a confidence interval or your allocation.</p></div>' : '<div class="value-block"><div class="value-label">Observed market cap</div><div class="value-amount">' + usd(p.mcap_usd) + '</div><div class="scenario-label">' + (p.mcap_usd == null ? 'This snapshot has no market-cap observation.' : 'Recorded value, not a pre-token estimate.') + '</div></div>';
    const strip = '<div class="input-strip"><div><span>Locked capital</span><strong>' + usd(p.tvl_usd) + '</strong></div><div><span>7-day TVL change</span><strong class="' + (p.change_7d >= 0 ? 'positive' : 'negative') + '">' + pct(p.change_7d) + '</strong></div><div><span>Tracking history</span><strong>' + (candidate && v.age_days != null ? v.age_days + ' days' : p.listed_at ? 'Since ' + escape(p.listed_at) : 'Unknown') + '</strong></div></div>';
    const bridge = candidate ? '<section class="detail-section"><h3>From the record to the estimate <small>' + v.peer_n + ' token peers</small></h3><div class="equation">' +
      [[v.intercept.toFixed(6), 'Intercept'], [v.slope.toFixed(6), 'Log TVL slope'], [Math.log(p.tvl_usd).toFixed(6), 'ln(TVL)']].map(a => '<div><strong>' + a[0] + '</strong><small>' + a[1] + '</small></div>').join('') + '</div><p class="detail-explanation">cap = exp(intercept + slope × ln(TVL)), rounded to dollars. Category, growth and age do not change this point estimate. Ranges use the larger LOO/WF absolute log-error q80; sample coverage ' + calibration.splits.leave_one_out.after.coverage_pct.toFixed(2) + '% / ' + calibration.splits.walk_forward.after.coverage_pct.toFixed(2) + '%, reusing calibration residuals. No future coverage guarantee.</p></section>' : '';
    const proxy = candidate ? '<section class="launch-proxy"><strong>Launch probability proxy · ' + (100 * p.token_launch_probability).toFixed(1) + '%</strong><p>' + p.launch_probability_basis.observed_token_records + ' / ' + p.launch_probability_basis.reference_records + ' other ' + (p.launch_probability_basis.scope === 'category' ? escape(p.category) : 'snapshot (global fallback)') + ' records have token markers. Target excluded; category needs 20 other records. Snapshot peer rate, not a prediction; no time horizon or verified launch. Does not affect rank or cap.</p></section>' : '';
    const e = p.economics;
    const economics = candidate ? '<section class="cost-verdict" aria-label="Hourly cost verdict"><div><strong>Cost verdict</strong><span>Reward unknown · defer transactions</span></div><dl><div><dt>Fees + capital / hour</dt><dd>' + range(e.cost_before_labor_usd_per_hour) + '</dd></div><div><dt>With $20/hour time</dt><dd>' + range(e.all_in_cost_usd_per_hour) + '</dd></div><div><dt>28-day break-even reward</dt><dd>' + range(e.break_even_reward_usd) + '</dd></div></dl><p>' + e.active_minutes.min + '–' + e.active_minutes.max + ' active minutes · $' + e.fee_ceiling_usd + ' fee ceiling + ' + dollars(e.capital_opportunity_cost_usd) + ' capital cost at assumed 5% APR. Principal at risk is separate. Rewards and net earnings/hour are unknown.</p></section>' : '';
    const plan = candidate ? '<section class="detail-section"><h3>' + (p.eligibility === 'conditional' ? 'A bounded trial, after verification' : 'An observation & research plan') + '<small>Access is unverified</small></h3><div class="plan-budget"><span>' + usd(p.budget.capital_usd) + ' principal ceiling</span><span>' + usd(p.budget.fee_limit_usd) + ' total fee stop</span><span>' + p.budget.period_days + '-day review</span></div>' +
      p.plan.map((s, i) => '<article class="plan-step"><h4><span class="step-number">' + (i + 1) + '</span>' + escape(s.title) + '</h4><p>' + escape(s.action) + '</p><div class="plan-meta"><span><b>Cost</b> ' + escape(s.cost) + '</span><span><b>Time</b> ' + escape(s.time) + '</span></div><p class="risk-note">' + escape(s.risk) + '</p></article>').join('') + '</section>' : '';
    $('#detail-content').innerHTML = '<header class="detail-header"><div class="detail-header-line"><span>Protocol detail / ' + (candidate ? 'Rank ' + p.rank : views[p.status].label) + '</span><button id="close-detail" class="close-detail" aria-label="Close protocol detail">×</button></div><h2 id="detail-title">' + escape(p.name) + '</h2><div class="detail-badges"><span>' + escape(p.category) + '</span><span>' + escape(p.chains.slice(0, 3).join(', ')) + '</span>' + (p.watchlist ? '<span class="watch-tag">Official watchlist</span>' : '') + '<span class="access-tag ' + p.eligibility + '">' + access[p.eligibility] + '</span></div></header><div class="detail-body">' + value + strip + proxy + economics + bridge + plan +
      '<section class="detail-section"><h3>Why this record is here</h3><p class="classification-note">' + escape(p.reason) + '<br>' + escape(p.eligibility_reason) + '</p><dl class="record-fields"><div><dt>Token symbol</dt><dd>' + escape(p.symbol) + '</dd></div><div><dt>CoinGecko record</dt><dd>' + escape(p.gecko_id) + '</dd></div><div><dt>First tracked</dt><dd>' + escape(p.listed_at) + '</dd></div><div><dt>Snapshot date</dt><dd>' + escape(data.as_of) + '</dd></div><div><dt>Protocol key</dt><dd>' + escape(p.slug) + '</dd></div><div><dt>All chains</dt><dd>' + escape(p.chains.join(', ')) + '</dd></div></dl></section></div>';
    $('#detail').showModal(); $('#detail').scrollTop = 0; $('#close-detail').focus();
    $('#close-detail').addEventListener('click', () => $('#detail').close());
  }
  $('#detail').addEventListener('close', () => { if (previousFocus && previousFocus.isConnected) previousFocus.focus(); });
  $('#detail').addEventListener('click', e => { if (e.target === $('#detail')) { const r = $('#detail').getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right) $('#detail').close(); } });
  document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => selectView(button.dataset.view)));
  $('#method-button').addEventListener('click', () => selectView('model'));
  $('#search').addEventListener('input', e => { state.query = e.target.value.trim().toLowerCase(); state.page = 0; render(); });
  ['category', 'chain'].forEach(id => $('#' + id).addEventListener('change', e => { state[id] = e.target.value; state.page = 0; render(); }));
  ['early', 'watchlist'].forEach(id => $('#' + id + '-only').addEventListener('change', e => { state[id] = e.target.checked; state.page = 0; render(); }));
  ['clear-filters', 'empty-reset'].forEach(id => $('#' + id).addEventListener('click', () => { resetFilters(); render(); }));
  document.querySelectorAll('[data-sort]').forEach(button => button.addEventListener('click', () => { const sort = button.dataset.sort; state.direction = state.sort === sort ? -state.direction : ['name', 'category', 'rank'].includes(sort) ? 1 : -1; state.sort = sort; state.page = 0; render(); }));
  $('#previous').addEventListener('click', () => { state.page--; render(); }); $('#next').addEventListener('click', () => { state.page++; render(); });
  $('#table-body').addEventListener('click', e => { const target = e.target.closest('[data-open]'); if (target) openDetail(target.dataset.open); });
  selectView('candidate');
}());
