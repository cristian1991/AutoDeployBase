import { defineEventHandler, readBody } from 'h3';
import { triggerEvent } from '@/lib/realtime/server';

export default defineEventHandler(async (event) => {
  try {
    const body = await readBody(event);
    const { channel, event: eventName, data, socketId } = body || {};

    if (!channel || !eventName) {
      event.node.res.statusCode = 400;
      return { error: 'channel and event are required' };
    }

    await triggerEvent({ channel, event: eventName, data, socketId });
    return { success: true };
  } catch (error) {
    console.error('Realtime trigger error:', error);
    event.node.res.statusCode = 500;
    return { error: 'Failed to trigger event' };
  }
});
