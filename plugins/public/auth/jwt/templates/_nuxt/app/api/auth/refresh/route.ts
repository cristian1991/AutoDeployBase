import { defineEventHandler, getCookie, setCookie } from 'h3';
import { prisma } from '~/server/utils/prisma';
import { verifyRefreshToken, generateTokenPair } from '~/plugins/auth-jwt/lib/auth/tokens';

export default defineEventHandler(async (event: any) => {
  try {
    const refreshToken = getCookie(event, 'refresh_token');

    if (!refreshToken) {
      event.node.res.statusCode = 401;
      return { error: 'Refresh token not found' };
    }

    const payload = verifyRefreshToken(refreshToken);
    if (!payload) {
      event.node.res.statusCode = 401;
      return { error: 'Invalid refresh token' };
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, email: true, name: true }
    });

    if (!user) {
      event.node.res.statusCode = 401;
      return { error: 'User not found' };
    }

    const tokens = generateTokenPair(user.id, user.email);
    const isProd = process.env.NODE_ENV === 'production';

    setCookie(event, 'access_token', tokens.accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: 15 * 60,
      path: '/'
    });

    setCookie(event, 'refresh_token', tokens.refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60,
      path: '/'
    });

    return {
      user,
      message: 'Token refreshed'
    };
  } catch (error) {
    console.error('Refresh error:', error);
    event.node.res.statusCode = 500;
    return { error: 'Token refresh failed' };
  }
});
