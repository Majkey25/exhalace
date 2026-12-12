import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { launch } from 'puppeteer-core';

// Run after npm run build with local Chrome (or CHROME_PATH) and Puppeteer from Lighthouse.
// node --test tests/contact.browser.mjs
const submit = '#poptavka button[type="submit"]';
const message = '#poptavka textarea';
const name = '#poptavka [name="name"]';
const status = '#poptavka [role="status"]';
const mobile = { width: 390, height: 844, isMobile: true, hasTouch: true };

async function submitBooking(t, viewport) {
  const html = await readFile('dist/kontakt/index.html', 'utf8');
  const browser = await launch({ channel: 'chrome', executablePath: process.env.CHROME_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setOfflineMode(true);
  await page.setViewport(viewport);
  await page.setContent(html);
  await page.evaluate(() => {
    window.fetch = (_, { body }) =>
      new Promise((resolve) => {
        window.payload = JSON.parse(body);
        window.reply = (success) => resolve(Response.json({ success }));
      });
  });

  const reply = async (success) => {
    await page.evaluate((value) => window.reply(value), success);
    await page.waitForSelector(`${submit}:enabled`);
  };
  await page.type('#poptavka [name="email"]', 'host@example.test');
  await page.type(message, 'Friday');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  assert.ok(await page.$(`${submit}:disabled`));
  return { page, reply };
}

test('a late booking confirmation preserves unsent edits for retry', async (t) => {
  const { page, reply } = await submitBooking(t, mobile);
  await page.type(message, ' at 18:00');
  assert.equal(await page.evaluate(() => window.payload.message), 'Friday');
  await reply(true);
  assert.equal(await page.$eval(message, (el) => el.value), 'Friday at 18:00');
  assert.ok(await page.$(`${message}:focus`));
  assert.match(await page.$eval(status, (el) => el.textContent), /změny.*nebyly odeslány/i);

  await page.tap(submit);
  assert.equal(await page.evaluate(() => window.payload.message), 'Friday at 18:00');
  await reply(false);
  assert.ok(await page.$(`${status}.is-error`));
  assert.equal(await page.$eval(message, (el) => el.value), 'Friday at 18:00');

  await page.tap(submit);
  assert.ok(await page.$(`${submit}:disabled`));
  assert.equal(await page.$eval(status, (el) => el.textContent), '');
  await reply('true');
  assert.equal(await page.$eval(message, (el) => el.value), '');
  assert.match(await page.$eval(status, (el) => el.textContent), /poptávka dorazila/i);
});

for (const [label, viewport, success, atBottom] of [
  ['phone', mobile, true],
  ['short phone', { ...mobile, height: 390 }, false],
  ['phone, field at bottom', mobile, true, true],
  ['desktop at 200%, reduced motion', { width: 720, height: 450, deviceScaleFactor: 2 }, false],
]) {
  test(`late feedback stays visible while editing the first field (${label})`, async (t) => {
    const { page, reply } = await submitBooking(t, viewport);
    if (!viewport.isMobile) {
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    }
    await page.type(name, 'Host');
    if (atBottom) await page.$eval(name, (el) => el.scrollIntoView({ block: 'end' }));
    const top = await page.$eval(name, (el) => el.getBoundingClientRect().top);
    await reply(success);
    assert.equal(await page.$eval(`${name}:focus`, (el) => el.value), 'Host');
    if (!atBottom) {
      assert.equal(await page.$eval(name, (el) => el.getBoundingClientRect().top), top);
    }
    const result = await page.$eval(status, (el) => {
      const { top, bottom } = el.getBoundingClientRect();
      const field = document.activeElement.getBoundingClientRect();
      const header = document.querySelector('.header').getBoundingClientRect();
      const visible = field.top >= header.bottom && top >= field.bottom && bottom <= innerHeight;
      return { text: el.textContent, visible };
    });
    assert.match(result.text, success ? /změny.*nebyly odeslány/i : /nepovedlo/i);
    assert.ok(result.visible, 'The entire result should fit below the focused input');
    await page.keyboard.press('Tab');
    assert.ok(await page.$('#poptavka [name="email"]:focus'));
  });
}

test('a late error stays visible when disabling Submit drops focus', async (t) => {
  const { page, reply } = await submitBooking(t, { ...mobile, height: 390 });
  await page.$eval(submit, (el) => el.scrollIntoView({ block: 'end' }));
  assert.ok(await page.evaluate(() => document.activeElement === document.body));
  await reply(false);
  assert.ok(await page.$(`${status}.is-error`));
  assert.ok(await page.$eval(status, (el) => el.getBoundingClientRect().bottom <= innerHeight));
});

test('a late response does not scroll back to an offscreen field', async (t) => {
  const { page, reply } = await submitBooking(t, mobile);
  await page.type(name, 'Host');
  await page.evaluate(() => scrollTo(0, 0));
  await reply(false);
  assert.equal(await page.evaluate(() => scrollY), 0);
  assert.ok(await page.$(`${status}.is-error`));
});
