import assert from 'node:assert/strict';
import test from 'node:test';
import { isCurrent } from '../scripts/check-deploy.mjs';

const live = { revision: 'abc', year: 2026, nextConcert: '2026-07-24' };

test('a concert stays upcoming through its Prague date, even in summer time', () => {
  assert.equal(isCurrent(live, 'abc', new Date('2026-07-24T21:59:59Z')), true);
  assert.equal(isCurrent(live, 'abc', new Date('2026-07-24T22:00:00Z')), false);
  assert.equal(isCurrent(live, 'abc', new Date('2026-07-28T03:17:00Z')), false);
});

test('without another concert, the UTC footer year still rolls over', () => {
  const state = { ...live, nextConcert: null };
  assert.equal(isCurrent(state, 'abc', new Date('2026-12-31T23:59:59Z')), true);
  assert.equal(isCurrent(state, 'abc', new Date('2027-01-01T00:00:00Z')), false);
});

test('an unconfirmed deployment or a missed push always rebuilds', () => {
  const now = new Date('2026-01-01T03:17:00Z');
  assert.equal(isCurrent(live, 'def', now), false);
  assert.equal(isCurrent(undefined, 'abc', now), false);
  for (const nextConcert of [undefined, '2026-02-29', 'bad', 123]) {
    assert.equal(isCurrent({ ...live, nextConcert }, 'abc', now), false);
  }
});
