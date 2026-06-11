import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { getDB, findMany, findUnique, count, create, update, remove } from '../lib/db';
import { paginationSchema, idParamSchema, create${Name}Schema, update${Name}Schema, ${Name} } from '../utils/validation';
import { paginated, success, created, noContent, error } from '../utils/response';

const TABLE = '${plural}';

export const ${name}Routes = new Hono();

// List all ${plural}
${name}Routes.get('/', zValidator('query', paginationSchema), async (c) => {
  const { page, limit } = c.req.valid('query');
  const skip = (page - 1) * limit;

  const db = getDB(c);
  const [items, total] = await Promise.all([
    findMany<${Name}>(db, TABLE, { skip, take: limit }),
    count(db, TABLE),
  ]);

  return paginated(c, items, total, page, limit);
});

// Get single ${name}
${name}Routes.get('/:id', zValidator('param', idParamSchema), async (c) => {
  const { id } = c.req.valid('param');
  const db = getDB(c);

  const item = await findUnique<${Name}>(db, TABLE, id);

  if (!item) {
    return error(c, '${Name} not found', 404);
  }

  return success(c, item);
});

// Create ${name}
${name}Routes.post('/', zValidator('json', create${Name}Schema), async (c) => {
  const data = c.req.valid('json');
  const db = getDB(c);

  const item = await create<${Name}>(db, TABLE, data);

  return created(c, item);
});

// Update ${name}
${name}Routes.put('/:id', zValidator('param', idParamSchema), zValidator('json', update${Name}Schema), async (c) => {
  const { id } = c.req.valid('param');
  const data = c.req.valid('json');
  const db = getDB(c);

  const existing = await findUnique<${Name}>(db, TABLE, id);
  if (!existing) {
    return error(c, '${Name} not found', 404);
  }

  const item = await update<${Name}>(db, TABLE, id, data);

  return success(c, item);
});

// Delete ${name}
${name}Routes.delete('/:id', zValidator('param', idParamSchema), async (c) => {
  const { id } = c.req.valid('param');
  const db = getDB(c);

  const existing = await findUnique<${Name}>(db, TABLE, id);
  if (!existing) {
    return error(c, '${Name} not found', 404);
  }

  await remove(db, TABLE, id);

  return noContent(c);
});
