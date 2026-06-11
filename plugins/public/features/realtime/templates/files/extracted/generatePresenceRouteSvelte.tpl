// @ts-nocheck
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getPresence } from '../../../../../lib/realtime/server';

export const GET: RequestHandler = async ({ url }) => {
  try {
    const channel = url.searchParams.get('channel') || '';
    if (!channel) {
      return json({ error: 'channel is required' }, { status: 400 });
    }

    const members = await getPresence(channel);
    return json({ members });
  } catch (error) {
    console.error('Realtime presence error:', error);
    return json({ error: 'Failed to fetch presence' }, { status: 500 });
  }
};
