import { json } from '@remix-run/node';
import { serialize } from 'cookie';
import { prisma } from '@/lib/prisma';
import { hashPassword, validatePasswordStrength } from '@/lib/auth/password';
import { generateTokenPair } from '@/lib/auth/tokens';

export async function action({ request }: { request: Request }) {
  try {
    const body = await request.json();
    const { email, password, name } = body;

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

    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase() }
    });

    if (existingUser) {
      return json({ error: 'Email already registered' }, { status: 409 });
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

    const accessCookie = serialize('access_token', accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: 15 * 60,
      path: '/'
    });

    const refreshCookie = serialize('refresh_token', refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60,
      path: '/'
    });

    return json(
      {
        user,
        message: 'Registration successful'
      },
      {
        headers: {
          'Set-Cookie': `${accessCookie}, ${refreshCookie}`
        }
      }
    );
  } catch (error) {
    console.error('Registration error:', error);
    return json({ error: 'Registration failed' }, { status: 500 });
  }
}
