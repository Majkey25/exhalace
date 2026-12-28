import type { APIRoute } from 'astro';
import { getConcerts } from '../content';

export const GET: APIRoute = async () => {
  // Use the start of the build so a build crossing midnight still gets a retry.
  const start = new Date(process.env.EXHALACE_BUILD_AT ?? Date.now());
  const { upcoming } = await getConcerts(start);
  return Response.json({
    revision: process.env.GITHUB_SHA ?? null,
    year: start.getUTCFullYear(),
    nextConcert: upcoming[0]?.date ?? null,
  });
};
