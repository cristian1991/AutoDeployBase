// @ts-nocheck
import type { APIRoute } from 'astro';

export const POST: APIRoute = async ({ request }) => {
  const body = await request.json();
  return new Response(JSON.stringify({ success: true, installed: body?.slug || null }), { status: 200, headers: { 'Content-Type': 'application/json' } });
};
