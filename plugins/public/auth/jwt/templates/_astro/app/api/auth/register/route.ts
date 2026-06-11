// @ts-nocheck
import type { APIRoute } from 'astro';
import { prisma } from '@/lib/prisma';
import { hashPassword, validatePasswordStrength } from '@/lib/auth/password';
import { generateTokenPair } from '@/lib/auth/tokens';

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const { email, password, name } = body || {};
    if (!email || !password) {
      return new Response(JSON.stringify({ error: 'Email and password are required' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return new Response(JSON.stringify({ error: 'Invalid email format' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }
    const passwordValidation = validatePasswordStrength(password);
    if (!passwordValidation.valid) {
      return new Response(JSON.stringify({ error: passwordValidation.errors[0] }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }
    const existingUser = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existingUser) {
      return new Response(JSON.stringify({ error: 'Email already registered' }), { status: 409, headers: { 'Content-Type': 'application/json' } });
    }
    const hashedPassword = await hashPassword(password);
    const user = await prisma.user.create({ data: { email: email.toLowerCase(), password: hashedPassword, name: name || null }, select: { id: true, email: true, name: true } });
    const { accessToken, refreshToken } = generateTokenPair(user.id, user.email);
    const headers = new Headers({ 'Content-Type': 'application/json' });
    headers.append('set-cookie', `access_token=${accessToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${15 * 60}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
    headers.append('set-cookie', `refresh_token=${refreshToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 60 * 60}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
    return new Response(JSON.stringify({ user, message: 'Registration successful' }), { status: 200, headers });
  } catch (error) {
    console.error('Registration error:', error);
    return new Response(JSON.stringify({ error: 'Registration failed' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
};
