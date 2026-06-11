/**
 * Supabase Admin Client
 * Use this client for elevated operations that bypass RLS
 * ONLY use server-side, never expose to client
 */

import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/supabase';

/**
 * Create a Supabase admin client that bypasses RLS
 * Use with caution - this has full database access
 */
export function createAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      'Missing SUPABASE_SERVICE_ROLE_KEY. Admin client requires service role key.'
    );
  }

  return createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Execute a database operation as admin (bypasses RLS)
 */
export async function asAdmin<T>(
  operation: (client: ReturnType<typeof createAdminClient>) => Promise<T>
): Promise<T> {
  const adminClient = createAdminClient();
  return operation(adminClient);
}

/**
 * Batch insert records (useful for seeding or bulk operations)
 */
export async function batchInsert<T extends keyof Database['public']['Tables']>(
  table: T,
  records: Database['public']['Tables'][T]['Insert'][]
): Promise<void> {
  const adminClient = createAdminClient();
  
  const { error } = await adminClient
    .from(table)
    .insert(records as any);

  if (error) {
    throw new Error(`Batch insert failed: ${error.message}`);
  }
}

/**
 * Delete all records from a table (use with caution!)
 */
export async function truncateTable<T extends keyof Database['public']['Tables']>(
  table: T
): Promise<void> {
  const adminClient = createAdminClient();
  
  const { error } = await adminClient
    .from(table)
    .delete()
    .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all

  if (error) {
    throw new Error(`Truncate failed: ${error.message}`);
  }
}
