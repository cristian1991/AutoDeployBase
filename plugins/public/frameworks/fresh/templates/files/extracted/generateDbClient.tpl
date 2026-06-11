/**
 * Database client for Fresh
 * Uses Deno KV for simple key-value storage
 * Or configure for PostgreSQL/SQLite with Prisma
 */

// Deno KV (built-in, edge-compatible)
const kv = await Deno.openKv();

export interface KVOptions {
  expireIn?: number; // milliseconds
}

/**
 * Get a value from KV store
 */
export async function get<T>(key: string[]): Promise<T | null> {
  const result = await kv.get<T>(key);
  return result.value;
}

/**
 * Set a value in KV store
 */
export async function set<T>(
  key: string[],
  value: T,
  options?: KVOptions,
): Promise<void> {
  await kv.set(key, value, options);
}

/**
 * Delete a value from KV store
 */
export async function del(key: string[]): Promise<void> {
  await kv.delete(key);
}

/**
 * List values by prefix
 */
export async function list<T>(
  prefix: string[],
  limit = 100,
): Promise<{ key: string[]; value: T }[]> {
  const entries: { key: string[]; value: T }[] = [];

  for await (const entry of kv.list<T>({ prefix }, { limit })) {
    entries.push({
      key: entry.key as string[],
      value: entry.value,
    });
  }

  return entries;
}

/**
 * Atomic transaction
 */
export function atomic() {
  return kv.atomic();
}

export { kv };

// Export for use with external databases
export async function query(sql: string, params: unknown[] = []) {
  // Implement based on your database choice
  // For PostgreSQL: use deno-postgres
  // For SQLite: use x/sqlite
  throw new Error("External database not configured");
}
