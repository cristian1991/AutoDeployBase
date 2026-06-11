import { json } from '@remix-run/node';
import { parse, serialize } from 'cookie';
import { prisma } from '@/lib/prisma';
import { verifyRefreshToken, generateTokenPair } from '@/lib/auth/tokens';

export async function action({ request }: { request: Request }) {
  try {
    const cookieHeader = request.headers.get('Cookie') || '';
    const cookieMap = parse(cookieHeader);
    const refreshToken = cookieMap.refresh_token;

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
    const isProd = process.env.NODE_ENV === 'production';

    const accessCookie = serialize('access_token', tokens.accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: 15 * 60,
      path: '/'
    });

    const refreshCookie = serialize('refresh_token', tokens.refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60,
      path: '/'
    });

    return json(
      { user, message: 'Token refreshed' },
      {
        headers: {
          'Set-Cookie': `${accessCookie}, ${refreshCookie}`
        }
      }
    );
  } catch (error) {
    console.error('Refresh error:', error);
    return json({ error: 'Token refresh failed' }, { status: 500 });
  }
}
