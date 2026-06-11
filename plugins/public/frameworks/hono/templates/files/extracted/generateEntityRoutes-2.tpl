import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { db } from '../lib/db';
import { paginationSchema, idParamSchema, create${Name}Schema, update${Name}Schema } from '../utils/validation';
import { paginated, success, created, noContent, error } from '../utils/response';

export const ${name}Routes = new Hono();

// List all ${plural}
${name}Routes.get('/', zValidator('query', paginationSchema), async (c) => {
  const { page, limit } = c.req.valid('query');
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    db.${name}.findMany({
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    db.${name}.count(),
  ]);

  return paginated(c, items, total, page, limit);
});

// Get single ${name}
${name}Routes.get('/:id', zValidator('param', idParamSchema), async (c) => {
  const { id } = c.req.valid('param');

  const item = await db.${name}.findUnique({
    where: { id },
  });

  if (!item) {
    return error(c, '${Name} not found', 404);
  }

  return success(c, item);
});

// Create ${name}
${name}Routes.post('/', zValidator('json', create${Name}Schema), async (c) => {
  const data = c.req.valid('json');

  const item = await db.${name}.create({ data });

  return created(c, item);
});

// Update ${name}
${name}Routes.put('/:id', zValidator('param', idParamSchema), zValidator('json', update${Name}Schema), async (c) => {
  const { id } = c.req.valid('param');
  const data = c.req.valid('json');

  try {
    const item = await db.${name}.update({
      where: { id },
      data,
    });

    return success(c, item);
  } catch (e) {
    return error(c, '${Name} not found', 404);
  }
});

// Delete ${name}
${name}Routes.delete('/:id', zValidator('param', idParamSchema), async (c) => {
  const { id } = c.req.valid('param');

  try {
    await db.${name}.delete({
      where: { id },
    });

    return noContent(c);
  } catch (e) {
    return error(c, '${Name} not found', 404);
  }
});
