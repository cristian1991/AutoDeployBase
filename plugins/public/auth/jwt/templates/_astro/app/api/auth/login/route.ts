// @ts-nocheck
import type { APIRoute } from 'astro';
import { prisma } from '@/lib/prisma';
import { generateTokenPair } from '@/lib/auth/tokens';
import { verifyPassword } from '@/lib/auth/password';

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const { email, password } = body || {};
    if (!email || !password) {
      return new Response(JSON.stringify({ error: 'Email and password are required' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) {
      return new Response(JSON.stringify({ error: 'Invalid email or password' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
    }
    const isValid = await verifyPassword(password, user.password);
    if (!isValid) {
      return new Response(JSON.stringify({ error: 'Invalid email or password' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
    }
    const { accessToken, refreshToken } = generateTokenPair(user.id, user.email);
    const headers = new Headers({ 'Content-Type': 'application/json' });
    headers.append('set-cookie', `access_token=${accessToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${15 * 60}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
    headers.append('set-cookie', `refresh_token=${refreshToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 60 * 60}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
    return new Response(JSON.stringify({ user: { id: user.id, email: user.email, name: user.name }, message: 'Login successful' }), { status: 200, headers });
  } catch (error) {
    console.error('Login error:', error);
    return new Response(JSON.stringify({ error: 'Login failed' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
};
