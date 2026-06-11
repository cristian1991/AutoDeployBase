// @ts-nocheck
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { serialize } from 'cookie';

export const POST: RequestHandler = async () => {
  const response = json({ message: 'Logged out successfully' });
  response.headers.append('set-cookie', serialize('access_token', '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', expires: new Date(0), path: '/' }));
  response.headers.append('set-cookie', serialize('refresh_token', '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', expires: new Date(0), path: '/' }));
  return response;
};
