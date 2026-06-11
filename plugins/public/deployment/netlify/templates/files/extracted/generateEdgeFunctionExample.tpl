/**
 * Example Netlify Edge Function
 * https://docs.netlify.com/edge-functions/overview/
 *
 * Edge functions run on Netlify's global edge network,
 * providing ultra-low latency responses.
 */

import type { Context } from "@netlify/edge-functions";

export default async function handler(
  request: Request,
  context: Context
): Promise<Response> {
  // Get geo information from edge
  const geo = context.geo;

  return new Response(
    JSON.stringify({
      message: "Hello from the edge!",
      location: {
        city: geo.city,
        country: geo.country?.name,
        timezone: geo.timezone,
      },
      timestamp: new Date().toISOString(),
    }),
    {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=60",
      },
    }
  );
}

// Configure which paths trigger this edge function
export const config = {
  path: "/api/edge/hello",
};
