import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { launch } from 'puppeteer-core';

// Run after npm run build with local Chrome and Puppeteer from Lighthouse.
// node --test tests/menu.browser.mjs
test('landscape navigation keeps keyboard focus visible', async (t) => {
  const html = await readFile('dist/index.html', 'utf8');
  const browser = await launch({ channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setOfflineMode(true);
  await page.setViewport({ width: 568, height: 320 });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.setContent(html);
  await page.focus('.header__menu');
  await page.keyboard.press('Enter');
  assert.ok(await page.$('#menu:popover-open a[href$="/kontakt/"]'));

  const controls = await page.$$('#menu a, #menu button');
  for (const control of controls) {
    await page.keyboard.press('Tab');
    const label = await control.evaluate((el) => el.textContent.trim());
    assert.ok(await control.evaluate((el) => el === document.activeElement), label);
    assert.ok(await control.isIntersectingViewport({ threshold: 1 }), label);
  }

  await page.keyboard.press('Tab');
  assert.ok(await page.$('main :focus'));
  assert.equal(await page.$('#menu:popover-open'), null);

  // Moving focus back to the trigger must not toggle the menu twice.
  await page.click('.header__menu');
  await page.keyboard.press('Tab');
  assert.ok(await page.$('#menu a:focus'));
  await page.click('.header__menu');
  assert.equal(await page.$('#menu:popover-open'), null);
});
