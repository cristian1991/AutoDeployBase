/**
 * Supabase Server Client (Astro)
 * Use this client for Astro server-side operations and API routes.
 */

import { createServerClient as createSSRServerClient } from '@supabase/ssr';
import type { Database } from '@/types/supabase';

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

export async function createServerClient(request?: Request) {
  const cookieHeader = request?.headers.get('cookie') || '';
  const cookies = parseCookies(cookieHeader);

  return createSSRServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookies;
        },
        setAll() {
          // Astro request handlers can return Response cookies separately.
          // Keep this as a no-op helper scaffold for portability purposes.
        },
      },
    }
  );
}

export async function getUser(request?: Request) {
  const supabase = await createServerClient(request);
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error) {
    console.error('Error getting user:', error.message);
    return null;
  }

  return user;
}

export async function getSession(request?: Request) {
  const supabase = await createServerClient(request);
  const { data: { session }, error } = await supabase.auth.getSession();

  if (error) {
    console.error('Error getting session:', error.message);
    return null;
  }

  return session;
}

export async function isAuthenticated(request?: Request): Promise<boolean> {
  const user = await getUser(request);
  return !!user;
}
