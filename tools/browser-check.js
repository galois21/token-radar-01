async (page) => {
  const checks = [];
  const failures = [];
  const requests = [];
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('request', request => requests.push(request.url()));
  const check = (name, pass, actual) => {
    checks.push({ name, pass: Boolean(pass), actual });
    if (!pass) failures.push(name);
  };
  const resultCount = async () => Number(await page.locator('#results strong').innerText());
  const slugs = async () => page.locator('#table-body tr').evaluateAll(rows => rows.map(row => row.dataset.slug));
  const data = await page.evaluate(() => window.RADAR);
  const evidence = await page.evaluate(() => window.RADAR_EVIDENCE);
  await page.reload();
  // Chromium file pages can retain navigator.onLine=true during emulated offline mode.
  // Verify the transport instead, in a separate disposable page without external traffic.
  const probe = await page.context().newPage();
  let networkFailure;
  probe.on('requestfailed', request => { networkFailure = request.failure()?.errorText; });
  await probe.goto('https://offline.invalid').catch(() => {});
  await probe.close();
  check('offline browser transport', networkFailure === 'net::ERR_INTERNET_DISCONNECTED', networkFailure);
  check('initial candidate count', await resultCount() === 198);
  check('input universe preserved', data.universe.length === 758 && new Set(data.universe.map(p => p.slug)).size === 758);
  check('watchlist summary', await page.locator('#metric-watchlist').innerText() === '40 / 40');
  check('dossier evidence matches generated model metrics', ['leave_one_out', 'walk_forward'].every(method => JSON.stringify(evidence.validation[method].metrics) === JSON.stringify(data.model.validation[method].metrics)));
  const brief = await page.locator('#validation-brief').innerText();
  check('visible holdout summary shows actual errors and weak baseline result', brief.includes('5.19×') && brief.includes('5.02×') && brief.includes('n=119') && brief.includes('n=57') && brief.includes('trail'));
  check('walk-forward caveat visible on default board', brief.includes('single snapshot, not a historical backtest'));
  const first = await slugs();
  await page.locator('#next').click();
  check('pagination next', (await slugs()).every(slug => !first.includes(slug)));
  await page.locator('#previous').click();
  check('pagination previous', JSON.stringify(await slugs()) === JSON.stringify(first));
  for (const field of ['name', 'category', 'tvl_usd', 'change_7d', 'implied_value_usd', 'rank']) {
    for (let pass = 0; pass < 2; pass++) {
      await page.locator('[data-sort="' + field + '"]').click();
      const direction = await page.locator('[data-sort="' + field + '"]').evaluate(button => button.closest('th').getAttribute('aria-sort'));
      const actual = await slugs();
      const expected = [...data.rows].sort((a, b) => {
        const x = a[field], y = b[field];
        if (x == null && y != null) return 1;
        if (y == null && x != null) return -1;
        const compare = (x, y) => x < y ? -1 : x > y ? 1 : 0;
        return (typeof x === 'number' ? x - y : compare(String(x || '').toLowerCase(), String(y || '').toLowerCase())) * (direction === 'ascending' ? 1 : -1) || compare(a.slug, b.slug);
      }).slice(0, 7).map(p => p.slug);
      check('sort ' + field + ' ' + direction, JSON.stringify(actual) === JSON.stringify(expected));
    }
  }
  await page.locator('[data-view="candidate"]').click();
  await page.locator('#watchlist-only').check();
  check('watchlist filter', await resultCount() === 40);
  await page.locator('#clear-filters').click();
  await page.locator('#category').selectOption('Lending');
  await page.locator('#early-only').check();
  check('early lending filter', await resultCount() === 12);
  check('filtered rows agree with input', (await slugs()).every(slug => data.rows.some(p => p.slug === slug && p.category === 'Lending' && p.tvl_usd < data.floor_usd)));
  await page.locator('#clear-filters').click();
  await page.locator('#chain').selectOption('Monad');
  check('chain filter', await resultCount() === data.rows.filter(p => p.chains.includes('Monad')).length);
  await page.locator('#search').fill('Curvance');
  check('combined search and chain', await resultCount() === 1 && (await slugs())[0] === 'curvance');
  await page.locator('.name-button[data-open="curvance"]').click();
  check('detail values and plan', await page.locator('#detail-title').innerText() === 'Curvance' && await page.locator('.plan-step').count() === 5 && (await page.locator('.value-amount').innerText()) === '$13.8m');
  const cost = await page.locator('.cost-verdict').innerText();
  check('detail hourly fees-capital and all-in cost match budget', cost.includes('$6.37–$7.69') && cost.includes('$26.37–$27.69') && cost.includes('$55.38–$63.72'));
  check('detail cost verdict preserves unknown reward and time basis', cost.includes('Reward unknown') && cost.includes('120–145') && cost.includes('5% APR'));
  await page.locator('.record-fields').scrollIntoViewIfNeeded();
  check('detail can reach final step and record', await page.locator('.record-fields').isVisible());
  await page.keyboard.press('Escape');
  check('escape closes detail', !await page.locator('#detail').isVisible());
  check('focus restored', await page.locator('.name-button[data-open="curvance"]').evaluate(button => button === document.activeElement));
  await page.locator('#clear-filters').click();
  await page.locator('#search').fill('no-record-matches-this-query');
  check('empty search state', await resultCount() === 0 && await page.locator('#empty-state').isVisible());
  await page.locator('#empty-reset').click();
  check('empty state reset', await resultCount() === 198);
  for (const [view, count] of [['existing', 416], ['excluded', 144]]) {
    await page.locator('[data-view="' + view + '"]').click();
    check(view + ' records', await resultCount() === count);
    check(view + ' candidate-only filters disabled', await page.locator('#early-only').isDisabled() && await page.locator('#watchlist-only').isDisabled());
    await page.locator('.name-button').first().click();
    check(view + ' classification detail', (await page.locator('.classification-note').innerText()).length > 40);
    await page.locator('#close-detail').click();
  }
  await page.locator('#method-button').click();
  check('model and arithmetic view', await page.locator('#model-panel').isVisible() && (await page.locator('#model-panel').innerText()).includes('119'));
  const modelText = await page.locator('#model-panel').innerText();
  check('model shows measured LOO and walk-forward errors and baseline', modelText.includes('91.99%') && modelText.includes('86.57%') && modelText.includes('88.30%') && modelText.includes('84.67%') && modelText.includes('32 missing dates'));
  check('model discloses contemporaneous walk-forward limitation', modelText.includes('not a historical backtest') && modelText.includes('Same-day cohorts'));
  check('all candidate cost verdicts published', modelText.includes('198 candidates defer transactions') && evidence.economics.verdict_count === 198);
  await page.locator('[data-view="candidate"]').click();
  const observer = data.rows.find(p => p.eligibility === 'observe');
  await page.locator('#search').fill(observer.slug);
  await page.locator('.name-button[data-open="' + observer.slug + '"]').click();
  const observerCost = await page.locator('.cost-verdict').innerText();
  check('observation verdict has zero fees-capital cost and explicit time cost', observerCost.includes('$0.00–$0.00') && observerCost.includes('$20.00–$20.00') && observerCost.includes('$25.00–$30.00'));
  await page.locator('#close-detail').click();
  await page.locator('#clear-filters').click();
  await page.setViewportSize({ width: 390, height: 844 });
  check('mobile has no document overflow', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  check('mobile table scrolls locally', await page.locator('.table-scroll').evaluate(e => e.scrollWidth > e.clientWidth));
  await page.locator('#search').fill('Curvance');
  await page.locator('.name-button[data-open="curvance"]').click();
  check('mobile detail fits viewport', await page.locator('#detail').evaluate(e => e.getBoundingClientRect().width <= innerWidth));
  check('mobile cost evidence stays inside the drawer', await page.locator('.cost-verdict').evaluate(e => e.getBoundingClientRect().right <= innerWidth));
  check('mobile detail has no horizontal content overflow', await page.locator('.detail-body').evaluate(e => e.scrollWidth <= e.clientWidth));
  await page.locator('#close-detail').click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('[data-view="candidate"]').click();
  await page.evaluate(() => window.scrollTo(0, 0));
  check('default footer is inside screenshot', await page.locator('.table-footer').evaluate(e => e.getBoundingClientRect().bottom <= innerHeight));
  check('no external requests', requests.every(url => url.startsWith('file:')), requests);
  check('no page errors', errors.length === 0, errors);
  return { pass: failures.length === 0, url: page.url(), viewport: page.viewportSize(), checks, failures };
}
