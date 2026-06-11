import { Context } from 'hono';

export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export function success<T>(c: Context, data: T, status: number = 200) {
  return c.json({ success: true, data }, status);
}

export function created<T>(c: Context, data: T) {
  return success(c, data, 201);
}

export function noContent(c: Context) {
  return c.body(null, 204);
}

export function paginated<T>(
  c: Context,
  items: T[],
  total: number,
  page: number,
  limit: number
): Response {
  const response: PaginatedResponse<T> = {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
  return c.json(response);
}

export function error(c: Context, message: string, status: number = 400) {
  return c.json({ success: false, error: message }, status);
}

export function validationError(c: Context, errors: Record<string, string[]>) {
  return c.json({
    success: false,
    error: 'Validation failed',
    details: errors,
  }, 422);
}
