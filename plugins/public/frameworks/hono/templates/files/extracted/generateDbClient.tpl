import { Context } from 'hono';

// D1 Database helper
export function getDB(c: Context) {
  const db = c.env.DB;
  if (!db) {
    throw new Error('D1 database not configured');
  }
  return db;
}

// Generic query helpers
export async function findMany<T>(
  db: D1Database,
  table: string,
  options: { skip?: number; take?: number; orderBy?: string } = {}
): Promise<T[]> {
  const { skip = 0, take = 10, orderBy = 'created_at DESC' } = options;
  const result = await db
    .prepare(`SELECT * FROM ${table} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
    .bind(take, skip)
    .all<T>();
  return result.results;
}

export async function findUnique<T>(
  db: D1Database,
  table: string,
  id: string
): Promise<T | null> {
  const result = await db
    .prepare(`SELECT * FROM ${table} WHERE id = ?`)
    .bind(id)
    .first<T>();
  return result;
}

export async function count(db: D1Database, table: string): Promise<number> {
  const result = await db
    .prepare(`SELECT COUNT(*) as count FROM ${table}`)
    .first<{ count: number }>();
  return result?.count ?? 0;
}

export async function create<T>(
  db: D1Database,
  table: string,
  data: Record<string, any>
): Promise<T> {
  const id = crypto.randomUUID();
  const keys = ['id', ...Object.keys(data)];
  const values = [id, ...Object.values(data)];
  const placeholders = keys.map(() => '?').join(', ');

  await db
    .prepare(`INSERT INTO ${table} (${keys.join(', ')}) VALUES (${placeholders})`)
    .bind(...values)
    .run();

  return findUnique<T>(db, table, id) as Promise<T>;
}

export async function update<T>(
  db: D1Database,
  table: string,
  id: string,
  data: Record<string, any>
): Promise<T> {
  const keys = Object.keys(data);
  const values = Object.values(data);
  const setClause = keys.map(k => `${k} = ?`).join(', ');

  await db
    .prepare(`UPDATE ${table} SET ${setClause}, updated_at = datetime('now') WHERE id = ?`)
    .bind(...values, id)
    .run();

  return findUnique<T>(db, table, id) as Promise<T>;
}

export async function remove(
  db: D1Database,
  table: string,
  id: string
): Promise<void> {
  await db.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(id).run();
}
