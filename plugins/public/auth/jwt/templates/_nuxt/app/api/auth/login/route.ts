import { defineEventHandler, readBody, setCookie } from 'h3';
import { prisma } from '~/server/utils/prisma';
import { verifyPassword } from '~/plugins/auth-jwt/lib/auth/password';
import { generateTokenPair } from '~/plugins/auth-jwt/lib/auth/tokens';

export default defineEventHandler(async (event: any) => {
  try {
    const body = await readBody(event);
    const { email, password } = body || {};

    if (!email || !password) {
      event.node.res.statusCode = 400;
      return { error: 'Email and password are required' };
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() }
    });

    if (!user) {
      event.node.res.statusCode = 401;
      return { error: 'Invalid email or password' };
    }

    const isValid = await verifyPassword(password, user.password);
    if (!isValid) {
      event.node.res.statusCode = 401;
      return { error: 'Invalid email or password' };
    }

    const { accessToken, refreshToken } = generateTokenPair(user.id, user.email);
    const isProd = process.env.NODE_ENV === 'production';

    setCookie(event, 'access_token', accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: 15 * 60,
      path: '/'
    });

    setCookie(event, 'refresh_token', refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60,
      path: '/'
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name
      },
      message: 'Login successful'
    };
  } catch (error) {
    console.error('Login error:', error);
    event.node.res.statusCode = 500;
    return { error: 'Login failed' };
  }
});
