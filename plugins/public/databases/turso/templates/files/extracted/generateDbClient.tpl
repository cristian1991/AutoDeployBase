/**
 * Turso Database Client
 * Edge-ready SQLite with global replication via libSQL
 */

import { drizzle } from 'drizzle-orm/libsql';
import { createClient } from '@libsql/client';
import * as schema from './schema';

// Determine if we're using embedded replica or remote
const useEmbeddedReplica = process.env.TURSO_SYNC_URL && process.env.NODE_ENV === 'production';

// Create libSQL client
export const client = createClient({
  url: process.env.TURSO_DATABASE_URL!,
  authToken: process.env.TURSO_AUTH_TOKEN,
  // Embedded replica configuration (for edge deployments)
  ...(useEmbeddedReplica && {
    syncUrl: process.env.TURSO_SYNC_URL,
    syncInterval: 60, // Sync every 60 seconds
  }),
});

// Create Drizzle instance with schema
export const db = drizzle(client, { schema });

// Export for type inference
export type Database = typeof db;

// Re-export schema for convenience
export { schema };

/**
 * Execute a raw SQL query
 */
export async function raw<T = unknown>(sql: string, args?: unknown[]): Promise<T[]> {
  const result = await client.execute({ sql, args: args || [] });
  return result.rows as T[];
}

/**
 * Execute multiple statements in a batch
 */
export async function batch(statements: { sql: string; args?: unknown[] }[]): Promise<void> {
  await client.batch(
    statements.map(s => ({ sql: s.sql, args: s.args || [] })),
    'write'
  );
}

/**
 * Execute a transaction
 */
export async function transaction<T>(
  fn: (tx: typeof db) => Promise<T>
): Promise<T> {
  return db.transaction(fn);
}

/**
 * Sync embedded replica (if using embedded mode)
 */
export async function syncReplica(): Promise<void> {
  if ('sync' in client) {
    await (client as any).sync();
  }
}

/**
 * Close the database connection
 */
export function close(): void {
  client.close();
}
