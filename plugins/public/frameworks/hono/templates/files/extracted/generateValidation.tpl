import { z } from 'zod';

// Query params validation
export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
});

export const idParamSchema = z.object({
  id: z.string().min(1),
});

// Entity schemas
${schemas || '// Add entity schemas here'}
