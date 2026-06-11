import { prisma } from './prisma';

/**
 * Database utilities and helpers for MongoDB
 */

/**
 * Paginate query results
 */
export interface PaginationParams {
  page?: number;
  limit?: number;
  cursor?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
    nextCursor?: string;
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

  const lastItem = data[data.length - 1];

  return {
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasMore: page * limit < total,
      nextCursor: lastItem?.id
    }
  };
}

/**
 * Cursor-based pagination (recommended for MongoDB)
 */
export async function cursorPaginate<T>(
  model: any,
  params: { cursor?: string; limit?: number } = {},
  options: any = {}
): Promise<{ data: T[]; nextCursor?: string }> {
  const limit = Math.min(100, Math.max(1, params.limit || 10));

  const queryOptions: any = {
    ...options,
    take: limit + 1 // Take one extra to check if there are more
  };

  if (params.cursor) {
    queryOptions.cursor = { id: params.cursor };
    queryOptions.skip = 1; // Skip the cursor item
  }

  const data = await model.findMany(queryOptions);

  let nextCursor: string | undefined;
  if (data.length > limit) {
    const nextItem = data.pop();
    nextCursor = nextItem?.id;
  }

  return { data, nextCursor };
}

/**
 * Transaction wrapper
 */
export async function withTransaction<T>(fn: (tx: typeof prisma) => Promise<T>): Promise<T> {
  return prisma.$transaction(fn);
}

/**
 * Text search helper (MongoDB full-text search)
 */
export function textSearch(searchTerm: string) {
  return {
    search: searchTerm
  };
}

/**
 * Generate ObjectId string
 */
export function generateObjectId(): string {
  const timestamp = Math.floor(Date.now() / 1000).toString(16);
  const randomPart = Array.from({ length: 16 }, () =>
    Math.floor(Math.random() * 16).toString(16)
  ).join('');
  return timestamp + randomPart;
}

export { prisma };
