import { defineEventHandler } from 'h3';
import { getServerSession } from '~/plugins/auth-jwt/lib/auth';

export default defineEventHandler(async (event: any) => {
  try {
    const user = await getServerSession(event);

    if (!user) {
      event.node.res.statusCode = 401;
      return { error: 'Not authenticated' };
    }

    return { user };
  } catch (error) {
    console.error('Me error:', error);
    event.node.res.statusCode = 500;
    return { error: 'Failed to get user' };
  }
});
