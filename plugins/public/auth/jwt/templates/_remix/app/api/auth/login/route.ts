import { json } from '@remix-run/node';
import { serialize } from 'cookie';
import { prisma } from '@/lib/prisma';
import { verifyPassword } from '@/lib/auth/password';
import { generateTokenPair } from '@/lib/auth/tokens';

export async function action({ request }: { request: Request }) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return json({ error: 'Email and password are required' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() }
    });

    if (!user) {
      return json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const isValid = await verifyPassword(password, user.password);
    if (!isValid) {
      return json({ error: 'Invalid email or password' }, { status: 401 });
    }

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
        user: {
          id: user.id,
          email: user.email,
          name: user.name
        },
        message: 'Login successful'
      },
      {
        headers: {
          'Set-Cookie': `${accessCookie}, ${refreshCookie}`
        }
      }
    );
  } catch (error) {
    console.error('Login error:', error);
    return json({ error: 'Login failed' }, { status: 500 });
  }
}
