/**
 * Database Utilities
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
 * Soft delete pattern (if using deleted_at column)
 */
export function withSoftDeletes<T extends { deletedAt: any }>(
  table: T
) {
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
 * Batch insert with chunking
 */
export async function batchInsert<T>(
  table: any,
  records: T[],
  chunkSize: number = 100
): Promise<void> {
  for (let i = 0; i < records.length; i += chunkSize) {
    const chunk = records.slice(i, i + chunkSize);
    await db.insert(table).values(chunk);
  }
}
