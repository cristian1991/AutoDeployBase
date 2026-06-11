// @ts-nocheck
import type { APIRoute } from 'astro';
import { getServerSession } from '@/lib/auth';

export const GET: APIRoute = async ({ request }) => {
  try {
    const user = await getServerSession(request);
    if (!user) {
      return new Response(JSON.stringify({ error: 'Not authenticated' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(JSON.stringify({ user }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  } catch (error) {
    console.error('Me error:', error);
    return new Response(JSON.stringify({ error: 'Failed to get user' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
};
