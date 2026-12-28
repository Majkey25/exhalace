import assert from 'node:assert/strict';
import test from 'node:test';
import { isCurrent } from '../scripts/check-deploy.mjs';

const expected = { revision: 'abc', baseUrl: 'https://example.com/' };
const live = { ...expected, builtOn: '2026-07-23', nextConcert: '2026-07-24' };

test('a concert stays upcoming through its Prague date, even in summer time', () => {
  assert.equal(isCurrent(live, expected, new Date('2026-07-24T21:59:59Z')), true);
  assert.equal(isCurrent(live, expected, new Date('2026-07-24T22:00:00Z')), false);
  assert.equal(isCurrent(live, expected, new Date('2026-07-28T03:17:00Z')), false);
});

test('without another concert, the UTC footer year still rolls over', () => {
  const state = { ...live, builtOn: '2026-12-30', nextConcert: null };
  assert.equal(isCurrent(state, expected, new Date('2026-12-31T23:59:59Z')), true);
  assert.equal(isCurrent(state, expected, new Date('2027-01-01T00:00:00Z')), false);
});

test('refresh remote thumbnails after six UTC days and retry missed refreshes', () => {
  const state = { ...live, nextConcert: null };
  assert.equal(isCurrent(state, expected, new Date('2026-07-28T23:59:59Z')), true);
  assert.equal(isCurrent(state, expected, new Date('2026-07-29T00:00:00Z')), false);
  assert.equal(isCurrent(state, expected, new Date('2026-08-03T03:17:00Z')), false);
});

test('an unconfirmed deployment or a missed push always rebuilds', () => {
  const now = new Date('2026-07-23T03:17:00Z');
  assert.equal(isCurrent(live, expected, now), true);
  assert.equal(isCurrent(live, { ...expected, revision: 'def' }, now), false);
  assert.equal(isCurrent(live, { ...expected, baseUrl: 'https://example.com/new/' }, now), false);
  assert.equal(isCurrent(undefined, expected, now), false);
  for (const builtOn of [undefined, '2026-07-24', 'bad', 123]) {
    assert.equal(isCurrent({ ...live, builtOn }, expected, now), false);
  }
  for (const nextConcert of [undefined, '2027-02-29', 'bad', 123]) {
    assert.equal(isCurrent({ ...live, nextConcert }, expected, now), false);
  }
});
