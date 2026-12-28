import type { APIRoute } from 'astro';
import { getConcerts } from '../content';
import { href } from '../site';

export const GET: APIRoute = async ({ site }) => {
  // Use the start of the build so a build crossing midnight still gets a retry.
  const start = new Date(process.env.EXHALACE_BUILD_AT ?? Date.now());
  const { upcoming } = await getConcerts(start);
  return Response.json({
    revision: process.env.GITHUB_SHA ?? null,
    baseUrl: new URL(href(), site).href,
    builtOn: start.toISOString().slice(0, 10),
    nextConcert: upcoming[0]?.date ?? null,
  });
};
