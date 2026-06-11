// @ts-nocheck
import type { APIRoute } from 'astro';

export const POST: APIRoute = async () => {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  headers.append('set-cookie', 'access_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  headers.append('set-cookie', 'refresh_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  return new Response(JSON.stringify({ message: 'Logged out successfully' }), { status: 200, headers });
};
