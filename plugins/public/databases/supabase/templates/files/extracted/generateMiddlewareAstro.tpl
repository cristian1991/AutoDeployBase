/**
 * Supabase Auth Helper (Astro)
 * Use this helper inside Astro middleware or route handlers.
 */

import { createServerClient } from '@supabase/ssr';

const protectedRoutes = ['/dashboard', '/settings', '/profile'];
const authRoutes = ['/login', '/signup', '/auth'];

function parseCookies(cookieHeader: string) {
  return cookieHeader
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const index = part.indexOf('=');
      return index === -1
        ? { name: part, value: '' }
        : { name: part.slice(0, index), value: decodeURIComponent(part.slice(index + 1)) };
    });
}

export async function withSupabaseAuth(request: Request) {
  const cookieHeader = request.headers.get('cookie') || '';
  const cookies = parseCookies(cookieHeader);

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookies;
        },
        setAll() {
          // Astro middleware/route handlers can set cookies on the returned Response.
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = new URL(request.url).pathname;
  const isProtectedRoute = protectedRoutes.some((route) => path.startsWith(route));
  const isAuthRoute = authRoutes.some((route) => path.startsWith(route));

  if (isProtectedRoute && !user) {
    return { redirect: `/login?redirect=${encodeURIComponent(path)}` };
  }

  if (isAuthRoute && user) {
    return { redirect: '/dashboard' };
  }

  return { user };
}
