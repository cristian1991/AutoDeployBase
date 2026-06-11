import { fetchAll, fetchOne, create, update, remove } from '@/lib/api';
import type { ${Name}, Create${Name}Input, Update${Name}Input } from '@/types/${name}';

const ENDPOINT = '/${plural}';

export const ${name}Api = {
  getAll: () => fetchAll<${Name}>(ENDPOINT),

  getById: (id: string) => fetchOne<${Name}>(ENDPOINT, id),

  create: (data: Create${Name}Input) => create<${Name}>(ENDPOINT, data),

  update: (id: string, data: Update${Name}Input) => update<${Name}>(ENDPOINT, id, data),

  delete: (id: string) => remove(ENDPOINT, id),
};
