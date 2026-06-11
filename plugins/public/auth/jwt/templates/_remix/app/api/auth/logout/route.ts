import { json } from '@remix-run/node';
import { serialize } from 'cookie';

export async function action() {
  const isProd = process.env.NODE_ENV === 'production';

  const clearAccessCookie = serialize('access_token', '', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    expires: new Date(0),
    path: '/'
  });

  const clearRefreshCookie = serialize('refresh_token', '', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    expires: new Date(0),
    path: '/'
  });

  return json(
    { message: 'Logged out successfully' },
    {
      headers: {
        'Set-Cookie': `${clearAccessCookie}, ${clearRefreshCookie}`
      }
    }
  );
}
