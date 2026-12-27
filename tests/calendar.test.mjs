import assert from 'node:assert/strict';
import test from 'node:test';
import { concertTimes } from '../src/calendar.ts';

test('a repeated Prague hour uses its first occurrence for either endpoint', () => {
  const { start, end } = concertTimes('2026-10-25', '02:30', '03:15', 2);
  assert.equal(start.toISOString(), '2026-10-25T00:30:00.000Z');
  assert.equal(end.toISOString(), '2026-10-25T02:15:00.000Z');
  const overnight = concertTimes('2027-10-30', '23:30', '02:10', 2);
  assert.equal(overnight.end.toISOString(), '2027-10-31T00:10:00.000Z');
});

test('the spring jump cannot put the end before or at the start', () => {
  const { start } = concertTimes('2026-03-29', '02:15', '04:00', 2);
  assert.equal(start.toISOString(), '2026-03-29T01:15:00.000Z');
  for (const end of ['03:15', '03:45']) {
    assert.throws(() => concertTimes('2026-03-29', '02:45', end, 2), /2026-03-29/);
  }
});

test('midnight and default durations keep their existing meaning', () => {
  const overnight = concertTimes('2026-12-31', '23:30', '01:00', 2);
  assert.equal(overnight.end.toISOString(), '2027-01-01T00:00:00.000Z');
  const summer = concertTimes('2026-07-14', '21:00', undefined, 3);
  assert.equal(summer.start.toISOString(), '2026-07-14T19:00:00.000Z');
  assert.equal(summer.end.toISOString(), '2026-07-14T22:00:00.000Z');
});
