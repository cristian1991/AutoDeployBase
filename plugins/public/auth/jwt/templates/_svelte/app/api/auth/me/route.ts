// @ts-nocheck
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getServerSession } from '../../../../../lib/auth';

export const GET: RequestHandler = async (event) => {
  try {
    const user = await getServerSession(event);
    if (!user) {
      return json({ error: 'Not authenticated' }, { status: 401 });
    }
    return json({ user });
  } catch (error) {
    console.error('Me error:', error);
    return json({ error: 'Failed to get user' }, { status: 500 });
  }
};
