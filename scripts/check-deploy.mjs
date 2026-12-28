import { appendFile } from 'node:fs/promises';
import { pragueDate } from '../src/calendar.ts';

export function isCurrent(state, revision, now) {
  if (!revision || state?.revision !== revision || state.year !== now.getUTCFullYear())
    return false;
  const { nextConcert } = state;
  if (nextConcert === null) return true;
  return (
    typeof nextConcert === 'string' &&
    Number.isFinite(Date.parse(nextConcert)) &&
    new Date(nextConcert).toISOString().slice(0, 10) === nextConcert &&
    nextConcert >= pragueDate(now)
  );
}

if (import.meta.main) {
  const { SITE, BASE, GITHUB_SHA, GITHUB_OUTPUT } = process.env;
  let state;
  try {
    const url = new URL(`${(BASE || '/').replace(/\/?$/, '/')}deploy.json`, SITE);
    const response = await fetch(url, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok) state = await response.json();
  } catch {
    console.warn('Cannot verify the live deployment. Rebuilding.');
  }
  if (isCurrent(state, GITHUB_SHA, new Date())) {
    console.log('The live revision, concert archive and footer year are current.');
    await appendFile(GITHUB_OUTPUT, 'skip=true\n');
  }
}
