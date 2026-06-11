// @ts-nocheck
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { prisma } from '../../../../../../../lib/prisma';
import { generateTokenPair } from '../../../../../lib/auth/tokens';
import { hashPassword, validatePasswordStrength } from '../../../../../lib/auth/password';
import { serialize } from 'cookie';

export const POST: RequestHandler = async ({ request }) => {
  try {
    const body = await request.json();
    const { email, password, name } = body || {};

    if (!email || !password) {
      return json({ error: 'Email and password are required' }, { status: 400 });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return json({ error: 'Invalid email format' }, { status: 400 });
    }

    const passwordValidation = validatePasswordStrength(password);
    if (!passwordValidation.valid) {
      return json({ error: passwordValidation.errors[0] }, { status: 400 });
    }

    const existingUser = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existingUser) {
      return json({ error: 'Email already registered' }, { status: 409 });
    }

    const hashedPassword = await hashPassword(password);
    const user = await prisma.user.create({
      data: { email: email.toLowerCase(), password: hashedPassword, name: name || null },
      select: { id: true, email: true, name: true }
    });

    const { accessToken, refreshToken } = generateTokenPair(user.id, user.email);
    const response = json({ user, message: 'Registration successful' });
    response.headers.append('set-cookie', serialize('access_token', accessToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 15 * 60, path: '/' }));
    response.headers.append('set-cookie', serialize('refresh_token', refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 7 * 24 * 60 * 60, path: '/' }));
    return response;
  } catch (error) {
    console.error('Registration error:', error);
    return json({ error: 'Registration failed' }, { status: 500 });
  }
};
