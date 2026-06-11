// @ts-nocheck
import type { APIRoute } from 'astro';
import { getPresence } from '@/lib/realtime/server';

export const GET: APIRoute = async ({ url }) => {
  try {
    const channel = url.searchParams.get('channel');

    if (!channel) {
      return new Response(JSON.stringify({ error: 'channel is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const members = await getPresence(channel);
    return new Response(JSON.stringify({ members }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    console.error('Realtime presence error:', error);
    return new Response(JSON.stringify({ error: 'Failed to fetch presence' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
