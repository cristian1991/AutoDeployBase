// @ts-nocheck
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { triggerEvent } from '../../../../../lib/realtime/server';

export const POST: RequestHandler = async ({ request }) => {
  try {
    const body = await request.json();
    const { channel, event: eventName, data, socketId } = body || {};

    if (!channel || !eventName) {
      return json({ error: 'channel and event are required' }, { status: 400 });
    }

    await triggerEvent({ channel, event: eventName, data, socketId });
    return json({ success: true });
  } catch (error) {
    console.error('Realtime trigger error:', error);
    return json({ error: 'Failed to trigger event' }, { status: 500 });
  }
};
