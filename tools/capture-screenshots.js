async (page) => {
  const root = '/home/galois21/workspace/token-radar';
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  const shots = [];
  const capture = async (filename, state) => {
    await page.screenshot({ path: root + '/screenshots/' + filename, fullPage: false });
    shots.push({ filename, state, viewport: page.viewportSize(), url: page.url() });
  };
  if (await page.locator('#results strong').innerText() !== '198') throw new Error('board is not the full 198-row view');
  await capture('1-board.png', { view: 'candidate', count: 198, validation: await page.locator('#validation-brief').innerText() });
  await page.locator('#search').fill('Curvance');
  await page.locator('.name-button[data-open="curvance"]').click();
  const record = await page.evaluate(() => window.RADAR.rows.find(p => p.slug === 'curvance'));
  if (!await page.locator('.cost-verdict').isVisible()) throw new Error('cost verdict not visible');
  await capture('2-detail.png', { view: 'detail', slug: record.slug, rank: record.rank, implied_value_usd: record.implied_value_usd, low_usd: record.low_usd, high_usd: record.high_usd, token_launch_probability: record.token_launch_probability, basis: record.launch_probability_basis, economics: record.economics });
  await page.locator('#close-detail').click();
  await page.locator('#clear-filters').click();
  await page.locator('#category').selectOption('Lending');
  await page.locator('#early-only').check();
  if (await page.locator('#results strong').innerText() !== '12') throw new Error('filtered count is not 12');
  await capture('3-filtered.png', { view: 'candidate', category: 'Lending', early: true, count: 12, visible_slugs: await page.locator('#table-body tr').evaluateAll(rows => rows.map(r => r.dataset.slug)) });
  return { captured_with: 'Playwright page.screenshot; native viewport PNG, no postprocessing', shots };
}
