import { appendFile } from 'node:fs/promises';
import { pragueDate } from '../src/calendar.ts';

const isDay = (value) =>
  typeof value === 'string' &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;

export function isCurrent(state, { revision, baseUrl }, now) {
  if (!revision || state?.revision !== revision || state.baseUrl !== baseUrl) return false;
  const { builtOn, nextConcert } = state;
  const today = now.toISOString().slice(0, 10);
  if (!isDay(builtOn) || builtOn > today || builtOn.slice(0, 4) !== today.slice(0, 4)) return false;
  // Retry remote thumbnails before a week of inactivity can evict the image cache.
  if (Date.parse(today) - Date.parse(builtOn) >= 6 * 86_400_000) return false;
  return nextConcert === null || (isDay(nextConcert) && nextConcert >= pragueDate(now));
}

if (import.meta.main) {
  const { SITE, BASE, GITHUB_SHA, GITHUB_OUTPUT } = process.env;
  let current = false;
  try {
    const baseUrl = new URL((BASE || '/').replace(/\/?$/, '/'), SITE).href;
    const response = await fetch(new URL('deploy.json', baseUrl), {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok) {
      current = isCurrent(await response.json(), { revision: GITHUB_SHA, baseUrl }, new Date());
    }
  } catch {
    console.warn('Cannot verify the live deployment. Rebuilding.');
  }
  if (current) {
    console.log('The live revision, concert archive and footer year are current.');
    await appendFile(GITHUB_OUTPUT, 'skip=true\n');
  }
}
