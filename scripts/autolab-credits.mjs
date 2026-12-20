import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

const url = new URL('/autolab/credits', process.argv[2] || 'http://127.0.0.1:3000');
const executablePath = process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
const browser = await chromium.launch({ executablePath });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  assert.equal((await page.goto(url.href)).status(), 200);
  assert.equal(await page.getByRole('link', { name: /Back to AutoLab/ }).getAttribute('href'), '/autolab');
  assert.equal(await page.locator('details').count(), 5);
  for (const width of [390, 768, 1366]) {
    await page.setViewportSize({ width, height: 780 });
    if (process.env.AUTOLAB_SHOTS) {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.screenshot({ path: process.env.AUTOLAB_SHOTS + '/credits-' + width + '.png' });
    }
    for (const row of await page.locator('details').all()) {
      const summary = row.locator('summary');
      await summary.focus();
      await page.keyboard.press('Enter');
      await row.locator('pre').waitFor({ state: 'visible' });
      assert.match(await row.locator('pre').innerText(), /Copyright/);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await summary.press('Enter');
    }
    console.log(width, 'all notices open by keyboard and fit');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
