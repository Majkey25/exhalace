/** Local day used for both the concert archive and the daily deployment check. */
export const pragueDate = (now: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Prague' }).format(now);

/** The calendar day after an ISO date: nextDay('2026-12-31') -> '2027-01-01'. */
export const nextDay = (date: string) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

const prague = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Prague',
  timeZoneName: 'longOffset',
});

const offset = (instant: number) => {
  const zone = prague.formatToParts(instant).find((part) => part.type === 'timeZoneName')?.value;
  const match = /^GMT([+-])(\d{2}):(\d{2})$/.exec(zone ?? '');
  if (!match) throw new RangeError('Unknown Prague time offset');
  return (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3])) * 60_000;
};

const pragueToUtc = (date: string, time: string) => {
  const wall = Date.parse(`${date}T${time}:00Z`);
  // RFC 5545 section 3.3.5 uses the earlier occurrence of a repeated hour
  // and the offset before the jump for a missing hour.
  const before = offset(wall - 86_400_000);
  const first = wall - before;
  const actual = offset(first);
  if (actual === before) return first;
  const adjusted = wall - actual;
  return offset(adjusted) === actual ? adjusted : first;
};

export const concertTimes = (
  date: string,
  time: string,
  end: string | undefined,
  hours: number,
) => {
  const start = pragueToUtc(date, time);
  const finish = end
    ? pragueToUtc(end > time ? date : nextDay(date), end)
    : start + hours * 3_600_000;
  if (finish <= start) {
    throw new RangeError(`Check Prague concert times on ${date}: ${time} to ${end}`);
  }
  return { start: new Date(start), end: new Date(finish) };
};
