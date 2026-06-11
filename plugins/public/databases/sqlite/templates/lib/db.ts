import { prisma } from './prisma';

/**
 * Database utilities and helpers for SQLite
 */

/**
 * Paginate query results
 */
export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
}

export async function paginate<T>(
  model: any,
  params: PaginationParams = {},
  options: any = {}
): Promise<PaginatedResult<T>> {
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(100, Math.max(1, params.limit || 10));
  const skip = (page - 1) * limit;

  const [data, total] = await Promise.all([
    model.findMany({
      ...options,
      skip,
      take: limit
    }),
    model.count({ where: options.where })
  ]);

  return {
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasMore: page * limit < total
    }
  };
}

/**
 * Transaction wrapper with automatic rollback
 * Note: SQLite supports transactions but with some limitations
 */
export async function withTransaction<T>(fn: (tx: typeof prisma) => Promise<T>): Promise<T> {
  return prisma.$transaction(fn);
}

/**
 * Soft delete utilities
 */
export function withSoftDelete(where: any = {}) {
  return {
    ...where,
    deletedAt: null
  };
}

/**
 * Generate a unique slug from a string
 */
export async function generateUniqueSlug(
  model: any,
  field: string,
  value: string
): Promise<string> {
  const baseSlug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  let slug = baseSlug;
  let counter = 1;

  while (true) {
    const existing = await model.findFirst({
      where: { [field]: slug }
    });

    if (!existing) break;

    slug = `${baseSlug}-${counter}`;
    counter++;
  }

  return slug;
}

/**
 * Check database connection
 */
export async function checkConnection(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

export { prisma };
