/**
 * Database Utilities for Turso/SQLite
 * Helper functions for common database operations
 */

import { db, schema } from './db';
import { eq, and, or, like, desc, asc, sql, count } from 'drizzle-orm';

export { eq, and, or, like, desc, asc, sql, count };

export interface PaginationOptions {
  page?: number;
  pageSize?: number;
  orderBy?: string;
  orderDir?: 'asc' | 'desc';
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
    hasMore: boolean;
  };
}

/**
 * Paginate query results
 */
export async function paginate<T>(
  query: any,
  countQuery: any,
  options: PaginationOptions = {}
): Promise<PaginatedResult<T>> {
  const page = Math.max(1, options.page || 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize || 10));
  const offset = (page - 1) * pageSize;

  // Get total count
  const [{ count: totalItems }] = await countQuery;

  // Get paginated data
  const data = await query.limit(pageSize).offset(offset);

  return {
    data,
    pagination: {
      page,
      pageSize,
      totalItems: Number(totalItems),
      totalPages: Math.ceil(Number(totalItems) / pageSize),
      hasMore: page * pageSize < Number(totalItems),
    },
  };
}

/**
 * Generate a unique slug
 */
export async function generateUniqueSlug(
  table: any,
  slugField: any,
  baseSlug: string
): Promise<string> {
  const slugify = (str: string) =>
    str
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

  let slug = slugify(baseSlug);
  let counter = 0;

  while (true) {
    const candidate = counter === 0 ? slug : `${slug}-${counter}`;
    const existing = await db
      .select({ id: table.id })
      .from(table)
      .where(eq(slugField, candidate))
      .limit(1);

    if (existing.length === 0) {
      return candidate;
    }
    counter++;
  }
}

/**
 * Full-text search using SQLite FTS5 (if available)
 * Note: Requires FTS5 extension and virtual table setup
 */
export async function fullTextSearch<T>(
  ftsTable: string,
  query: string,
  options?: { limit?: number; offset?: number }
): Promise<T[]> {
  const limit = options?.limit || 10;
  const offset = options?.offset || 0;

  const results = await db.run(sql`
    SELECT * FROM ${sql.raw(ftsTable)}
    WHERE ${sql.raw(ftsTable)} MATCH ${query}
    ORDER BY rank
    LIMIT ${limit} OFFSET ${offset}
  `);

  return results.rows as T[];
}

/**
 * Soft delete pattern helper
 */
export function withSoftDeletes<T extends { deletedAt: any }>(table: T) {
  return {
    notDeleted: () => sql`${table.deletedAt} IS NULL`,
    onlyDeleted: () => sql`${table.deletedAt} IS NOT NULL`,
  };
}

/**
 * Search helper with LIKE queries
 */
export function searchLike(field: any, searchTerm: string) {
  return like(field, `%${searchTerm}%`);
}

/**
 * Get current timestamp in SQLite format
 */
export function now(): string {
  return new Date().toISOString();
}

/**
 * Upsert (insert or update)
 */
export async function upsert<T>(
  table: any,
  data: T,
  conflictFields: (keyof T)[]
): Promise<void> {
  await db
    .insert(table)
    .values(data)
    .onConflictDoUpdate({
      target: conflictFields.map((f) => table[f]),
      set: data,
    });
}
