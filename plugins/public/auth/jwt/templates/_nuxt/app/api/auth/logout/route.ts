import { defineEventHandler, setCookie } from 'h3';

export default defineEventHandler((event: any) => {
  const isProd = process.env.NODE_ENV === 'production';

  setCookie(event, 'access_token', '', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    expires: new Date(0),
    path: '/'
  });

  setCookie(event, 'refresh_token', '', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    expires: new Date(0),
    path: '/'
  });

  return { message: 'Logged out successfully' };
});
