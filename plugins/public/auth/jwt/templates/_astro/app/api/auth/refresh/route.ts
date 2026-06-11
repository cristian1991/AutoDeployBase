// @ts-nocheck
import type { APIRoute } from 'astro';
import { parse } from 'cookie';
import { prisma } from '@/lib/prisma';
import { verifyRefreshToken, generateTokenPair } from '@/lib/auth/tokens';

export const POST: APIRoute = async ({ request }) => {
  try {
    const cookieHeader = request.headers.get('cookie') || '';
    const refreshToken = parse(cookieHeader).refresh_token;
    if (!refreshToken) {
      return new Response(JSON.stringify({ error: 'Refresh token not found' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
    }
    const payload = verifyRefreshToken(refreshToken);
    if (!payload) {
      return new Response(JSON.stringify({ error: 'Invalid refresh token' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
    }
    const user = await prisma.user.findUnique({ where: { id: payload.userId }, select: { id: true, email: true, name: true } });
    if (!user) {
      return new Response(JSON.stringify({ error: 'User not found' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
    }
    const tokens = generateTokenPair(user.id, user.email);
    const headers = new Headers({ 'Content-Type': 'application/json' });
    headers.append('set-cookie', `access_token=${tokens.accessToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${15 * 60}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
    headers.append('set-cookie', `refresh_token=${tokens.refreshToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 60 * 60}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
    return new Response(JSON.stringify({ user, message: 'Token refreshed' }), { status: 200, headers });
  } catch (error) {
    console.error('Refresh error:', error);
    return new Response(JSON.stringify({ error: 'Token refresh failed' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
};
