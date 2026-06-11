// @ts-nocheck
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { prisma } from '../../../../../../../lib/prisma';
import { generateTokenPair } from '../../../../../lib/auth/tokens';
import { verifyPassword } from '../../../../../lib/auth/password';
import { serialize } from 'cookie';

export const POST: RequestHandler = async ({ request }) => {
  try {
    const body = await request.json();
    const { email, password } = body || {};

    if (!email || !password) {
      return json({ error: 'Email and password are required' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) {
      return json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const isValid = await verifyPassword(password, user.password);
    if (!isValid) {
      return json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const { accessToken, refreshToken } = generateTokenPair(user.id, user.email);
    const response = json({
      user: { id: user.id, email: user.email, name: user.name },
      message: 'Login successful'
    });
    response.headers.append('set-cookie', serialize('access_token', accessToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 15 * 60, path: '/' }));
    response.headers.append('set-cookie', serialize('refresh_token', refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 7 * 24 * 60 * 60, path: '/' }));
    return response;
  } catch (error) {
    console.error('Login error:', error);
    return json({ error: 'Login failed' }, { status: 500 });
  }
};
