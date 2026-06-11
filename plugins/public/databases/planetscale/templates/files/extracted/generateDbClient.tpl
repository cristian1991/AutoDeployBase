/**
 * PlanetScale Database Client
 * Edge-ready serverless MySQL connection with Drizzle ORM
 */

import { drizzle } from 'drizzle-orm/planetscale-serverless';
import { Client } from '@planetscale/database';
import * as schema from './schema';

// Create PlanetScale client
const client = new Client({
  url: process.env.DATABASE_URL,
  // Or use individual credentials:
  // host: process.env.DATABASE_HOST,
  // username: process.env.DATABASE_USERNAME,
  // password: process.env.DATABASE_PASSWORD,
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
export async function raw<T = unknown>(
  query: string,
  params?: unknown[]
): Promise<T[]> {
  const result = await client.execute(query, params);
  return result.rows as T[];
}

/**
 * Execute a transaction
 */
export async function transaction<T>(
  fn: (tx: typeof db) => Promise<T>
): Promise<T> {
  // PlanetScale doesn't support traditional transactions
  // Use Drizzle's transaction helper which handles this
  return db.transaction(fn);
}
