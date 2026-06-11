import { defineEventHandler, getQuery } from 'h3';
import { getPresence } from '@/lib/realtime/server';

export default defineEventHandler(async (event) => {
  try {
    const query = getQuery(event);
    const channel = String(query.channel || '');

    if (!channel) {
      event.node.res.statusCode = 400;
      return { error: 'channel is required' };
    }

    const members = await getPresence(channel);
    return { members };
  } catch (error) {
    console.error('Realtime presence error:', error);
    event.node.res.statusCode = 500;
    return { error: 'Failed to fetch presence' };
  }
});
