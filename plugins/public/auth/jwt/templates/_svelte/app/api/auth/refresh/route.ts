// @ts-nocheck
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { parse, serialize } from 'cookie';
import { prisma } from '../../../../../../../lib/prisma';
import { generateTokenPair, verifyRefreshToken } from '../../../../../lib/auth/tokens';

export const POST: RequestHandler = async ({ request }) => {
  try {
    const cookieHeader = request.headers.get('cookie') || '';
    const cookies = parse(cookieHeader);
    const refreshToken = cookies.refresh_token;

    if (!refreshToken) {
      return json({ error: 'Refresh token not found' }, { status: 401 });
    }

    const payload = verifyRefreshToken(refreshToken);
    if (!payload) {
      return json({ error: 'Invalid refresh token' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, email: true, name: true }
    });
    if (!user) {
      return json({ error: 'User not found' }, { status: 401 });
    }

    const tokens = generateTokenPair(user.id, user.email);
    const response = json({ user, message: 'Token refreshed' });
    response.headers.append('set-cookie', serialize('access_token', tokens.accessToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 15 * 60, path: '/' }));
    response.headers.append('set-cookie', serialize('refresh_token', tokens.refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 7 * 24 * 60 * 60, path: '/' }));
    return response;
  } catch (error) {
    console.error('Refresh error:', error);
    return json({ error: 'Token refresh failed' }, { status: 500 });
  }
};
