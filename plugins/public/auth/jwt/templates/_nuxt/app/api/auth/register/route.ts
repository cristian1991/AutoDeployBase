import { defineEventHandler, readBody, setCookie } from 'h3';
import { prisma } from '~/server/utils/prisma';
import { hashPassword, validatePasswordStrength } from '~/plugins/auth-jwt/lib/auth/password';
import { generateTokenPair } from '~/plugins/auth-jwt/lib/auth/tokens';

export default defineEventHandler(async event => {
  try {
    const body = await readBody(event);
    const { email, password, name } = body || {};

    if (!email || !password) {
      return { error: 'Email and password are required' };
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return { error: 'Invalid email format' };
    }

    const passwordValidation = validatePasswordStrength(password);
    if (!passwordValidation.valid) {
      return { error: passwordValidation.errors[0] };
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase() }
    });

    if (existingUser) {
      event.node.res.statusCode = 409;
      return { error: 'Email already registered' };
    }

    const hashedPassword = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        email: email.toLowerCase(),
        password: hashedPassword,
        name: name || null
      },
      select: { id: true, email: true, name: true }
    });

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
      user,
      message: 'Registration successful'
    };
  } catch (error) {
    console.error('Registration error:', error);
    event.node.res.statusCode = 500;
    return { error: 'Registration failed' };
  }
});
