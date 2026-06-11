// @ts-nocheck
import type { APIRoute } from 'astro';
import { triggerEvent } from '@/lib/realtime/server';

export const POST: APIRoute = async ({ request }) => {
  try {
    const { channel, event, data, socketId } = await request.json();

    if (!channel || !event) {
      return new Response(JSON.stringify({ error: 'channel and event are required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    await triggerEvent({ channel, event, data, socketId });
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    console.error('Realtime trigger error:', error);
    return new Response(JSON.stringify({ error: 'Failed to trigger event' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
