/**
 * Supabase Client (Browser)
 * Use this client for client-side operations
 */

import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/types/supabase';

export type { Database };

/**
 * Create a Supabase client for browser usage
 */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

/**
 * Singleton instance for convenience
 */
let browserClient: ReturnType<typeof createClient> | null = null;

export function getSupabase() {
  if (typeof window === 'undefined') {
    throw new Error('getSupabase() should only be called on the client. Use createServerClient() for server-side.');
  }
  
  if (!browserClient) {
    browserClient = createClient();
  }
  
  return browserClient;
}

// Export the singleton as default
export const supabase = typeof window !== 'undefined' ? getSupabase() : null;
