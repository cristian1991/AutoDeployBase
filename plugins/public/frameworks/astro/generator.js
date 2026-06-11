const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
/**
 * Astro Framework Generator
 *
 * Generates Astro applications with React islands, TypeScript, and Tailwind CSS.
 * Returns array of { path, content } for idempotent generation.
 */

/**
 * Generate Astro application files
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @returns {Array<{path: string, content: string}>}
 */
export async function generate(config, context) {
  const files = [];
  const { projectName, entities = [] } = context;

  // Core Astro files
  files.push(generateAstroConfig());
  files.push(generateTailwindConfig());
  files.push(generateTSConfig());
  files.push(generateEnvDTS());
  files.push(generateLayout(projectName));
  files.push(generateIndexPage(projectName, entities));
  files.push(generateGlobalCSS());

  // Utils
  files.push(generateDbUtil(config));

  // React island components
  files.push(...generateReactComponents());

  // Generate entity pages and API routes
  for (const entity of entities) {
    files.push(...generateEntityFiles(entity, config));
  }

  return files;
}

function generateAstroConfig() {
  return {
    path: 'astro.config.mjs',
    content: readTemplate('extracted', 'generateAstroConfig.tpl')
  };
}

function generateTailwindConfig() {
  return {
    path: 'tailwind.config.mjs',
    content: readTemplate('extracted', 'generateTailwindConfig.tpl')
  };
}

function generateTSConfig() {
  return {
    path: 'tsconfig.json',
    content: JSON.stringify({
      extends: 'astro/tsconfigs/strict',
      compilerOptions: {
        baseUrl: '.',
        paths: {
          '@/*': ['src/*']
        },
        jsx: 'react-jsx',
        jsxImportSource: 'react'
      }
    }, null, 2)
  };
}

function generateEnvDTS() {
  return {
    path: 'src/env.d.ts',
    content: readTemplate('extracted', 'generateEnvDTS.tpl')
  };
}

function generateLayout(projectName) {
  const title = projectName.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  return {
    path: 'src/layouts/Layout.astro',
    content: readTemplate('extracted', 'generateLayout.tpl')
  };
}

function generateIndexPage(projectName, entities) {
  const title = projectName.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  const entityLinks = entities.map(e => {
    const name = e.name.toLowerCase();
    const plural = name.endsWith('s') ? name : name + 's';
    const displayName = e.name.charAt(0).toUpperCase() + e.name.slice(1);

    return `      <a
        href="/${plural}"
        class="group rounded-lg border border-transparent px-5 py-4 transition-colors hover:border-gray-300 hover:bg-gray-100 dark:hover:border-gray-700 dark:hover:bg-gray-800"
      >
        <h2 class="mb-3 text-2xl font-semibold">
          ${displayName}s
          <span class="inline-block transition-transform group-hover:translate-x-1">
            &rarr;
          </span>
        </h2>
        <p class="m-0 max-w-[30ch] text-sm text-muted-foreground">
          Manage ${name} records
        </p>
      </a>`;
  }).join('\n\n');

  return {
    path: 'src/pages/index.astro',
    content: readTemplate('extracted', 'generateIndexPage.tpl')
  };
}

function generateGlobalCSS() {
  return {
    path: 'src/styles/global.css',
    content: readTemplate('extracted', 'generateGlobalCSS.tpl')
  };
}

function generateDbUtil(config) {
  const database = config.database || 'postgresql';

  if (database === 'mongodb') {
    return {
      path: 'src/lib/db.ts',
      content: readTemplate('extracted', 'generateDbUtil.tpl')
    };
  }

  return {
    path: 'src/lib/db.ts',
    content: readTemplate('extracted', 'connectDB.tpl')
  };
}

function generateReactComponents() {
  return [
    {
      path: 'src/components/ui/Button.tsx',
      content: readTemplate('extracted', 'generateReactComponents.tpl')
    },
    {
      path: 'src/components/ui/Input.tsx',
      content: readTemplate('extracted', 'generateReactComponents-2.tpl')
    },
    {
      path: 'src/components/ui/Card.tsx',
      content: readTemplate('extracted', 'generateReactComponents-3.tpl')
    },
    {
      path: 'src/lib/utils.ts',
      content: readTemplate('extracted', 'CardFooter.tpl')
    }
  ];
}

function generateEntityFiles(entity, config) {
  const files = [];
  const name = entity.name.toLowerCase();
  const plural = name.endsWith('s') ? name : name + 's';
  const Name = entity.name.charAt(0).toUpperCase() + entity.name.slice(1);
  const fields = entity.fields || [];

  // List page
  files.push({
    path: `src/pages/${plural}/index.astro`,
    content: generateListPage(entity, Name, plural, name, fields)
  });

  // Detail page
  files.push({
    path: `src/pages/${plural}/[id].astro`,
    content: generateDetailPage(entity, Name, plural, name, fields)
  });

  // New page
  files.push({
    path: `src/pages/${plural}/new.astro`,
    content: generateNewPage(entity, Name, plural, name, fields)
  });

  // API routes
  files.push({
    path: `src/pages/api/${plural}/index.ts`,
    content: generateAPIIndexRoute(entity, Name, name, fields)
  });

  files.push({
    path: `src/pages/api/${plural}/[id].ts`,
    content: generateAPIDetailRoute(entity, Name, name, fields)
  });

  // React form component (island)
  files.push({
    path: `src/components/${Name}Form.tsx`,
    content: generateFormComponent(entity, Name, plural, name, fields)
  });

  return files;
}

function generateListPage(entity, Name, plural, name, fields) {
  const displayFields = fields.slice(0, 4);

  return `---
import Layout from '../../layouts/Layout.astro';
import { db } from '../../lib/db';

const page = Number(Astro.url.searchParams.get('page') || '1');
const limit = 10;
const skip = (page - 1) * limit;

const [items, total] = await Promise.all([
  db.${name}.findMany({
    skip,
    take: limit,
    orderBy: { createdAt: 'desc' },
  }),
  db.${name}.count(),
]);

const totalPages = Math.ceil(total / limit);
---

<Layout title="${Name}s">
  <div class="container mx-auto py-8">
    <div class="flex items-center justify-between mb-6">
      <h1 class="text-3xl font-bold">${Name}s</h1>
      <a
        href="/${plural}/new"
        class="inline-flex items-center justify-center h-10 px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90"
      >
        Add ${Name}
      </a>
    </div>

    <div class="rounded-md border">
      <table class="w-full caption-bottom text-sm">
        <thead class="[&_tr]:border-b">
          <tr class="border-b">
${displayFields.map(f => `            <th class="h-12 px-4 text-left align-middle font-medium text-muted-foreground">${f.name.charAt(0).toUpperCase() + f.name.slice(1)}</th>`).join('\n')}
            <th class="h-12 px-4 text-left align-middle font-medium text-muted-foreground w-[100px]">Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr class="border-b">
              <td colspan="${displayFields.length + 1}" class="p-4 text-center text-muted-foreground">
                No ${name}s found.
              </td>
            </tr>
          ) : (
            items.map((item) => (
              <tr class="border-b transition-colors hover:bg-muted/50">
${displayFields.map(f => `                <td class="p-4 align-middle">{String(item.${f.name} ?? '')}</td>`).join('\n')}
                <td class="p-4 align-middle">
                  <a
                    href={\`/${plural}/\${item.id}\`}
                    class="text-primary hover:underline text-sm"
                  >
                    Edit
                  </a>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>

    {totalPages > 1 && (
      <div class="flex items-center justify-center gap-2 mt-4">
        <a
          href={\`/${plural}?page=\${page - 1}\`}
          class:list={[
            'inline-flex items-center justify-center h-9 px-3 rounded-md border text-sm font-medium',
            page <= 1 ? 'pointer-events-none opacity-50' : 'hover:bg-accent'
          ]}
        >
          Previous
        </a>
        <span class="text-sm text-muted-foreground">
          Page {page} of {totalPages}
        </span>
        <a
          href={\`/${plural}?page=\${page + 1}\`}
          class:list={[
            'inline-flex items-center justify-center h-9 px-3 rounded-md border text-sm font-medium',
            page >= totalPages ? 'pointer-events-none opacity-50' : 'hover:bg-accent'
          ]}
        >
          Next
        </a>
      </div>
    )}
  </div>
</Layout>
`;
}

function generateDetailPage(entity, Name, plural, name, fields) {
  return `---
import Layout from '../../layouts/Layout.astro';
import ${Name}Form from '../../components/${Name}Form';
import { db } from '../../lib/db';

const { id } = Astro.params;

const item = await db.${name}.findUnique({
  where: { id },
});

if (!item) {
  return Astro.redirect('/404');
}
---

<Layout title={\`Edit ${Name}\`}>
  <div class="container mx-auto py-8 max-w-2xl">
    <${Name}Form client:load item={item} />
  </div>
</Layout>
`;
}

function generateNewPage(entity, Name, plural, name, fields) {
  return `---
import Layout from '../../layouts/Layout.astro';
import ${Name}Form from '../../components/${Name}Form';
---

<Layout title="New ${Name}">
  <div class="container mx-auto py-8 max-w-2xl">
    <${Name}Form client:load />
  </div>
</Layout>
`;
}

function generateAPIIndexRoute(entity, Name, name, fields) {
  return `import type { APIRoute } from 'astro';
import { db } from '../../lib/db';

export const GET: APIRoute = async ({ url }) => {
  const page = Number(url.searchParams.get('page') || '1');
  const limit = Number(url.searchParams.get('limit') || '10');
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    db.${name}.findMany({
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    db.${name}.count(),
  ]);

  return new Response(JSON.stringify({
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }), {
    headers: { 'Content-Type': 'application/json' },
  });
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const data = await request.json();

    const item = await db.${name}.create({ data });

    return new Response(JSON.stringify(item), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: 'Failed to create ${name}' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
`;
}

function generateAPIDetailRoute(entity, Name, name, fields) {
  return `import type { APIRoute } from 'astro';
import { db } from '../../lib/db';

export const GET: APIRoute = async ({ params }) => {
  const item = await db.${name}.findUnique({
    where: { id: params.id },
  });

  if (!item) {
    return new Response(JSON.stringify({ error: '${Name} not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify(item), {
    headers: { 'Content-Type': 'application/json' },
  });
};

export const PUT: APIRoute = async ({ params, request }) => {
  try {
    const data = await request.json();

    const item = await db.${name}.update({
      where: { id: params.id },
      data,
    });

    return new Response(JSON.stringify(item), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: 'Failed to update ${name}' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};

export const DELETE: APIRoute = async ({ params }) => {
  try {
    await db.${name}.delete({
      where: { id: params.id },
    });

    return new Response(null, { status: 204 });
  } catch (error) {
    return new Response(JSON.stringify({ error: 'Failed to delete ${name}' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
`;
}

function generateFormComponent(entity, Name, plural, name, fields) {
  const fieldInputs = fields.map(f => {
    const label = f.name.charAt(0).toUpperCase() + f.name.slice(1);
    if (f.type === 'boolean' || f.type === 'Boolean') {
      return `        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="${f.name}"
            checked={formData.${f.name} || false}
            onChange={(e) => setFormData({ ...formData, ${f.name}: e.target.checked })}
            className="h-4 w-4"
          />
          <label htmlFor="${f.name}">${label}</label>
        </div>`;
    }
    const inputType = (f.type === 'number' || f.type === 'Int' || f.type === 'Float') ? 'number'
      : (f.type === 'Date' || f.type === 'DateTime') ? 'datetime-local'
        : 'text';
    return `        <div>
          <label htmlFor="${f.name}" className="block text-sm font-medium mb-1">
            ${label}${f.required !== false ? ' *' : ''}
          </label>
          <Input
            id="${f.name}"
            name="${f.name}"
            type="${inputType}"
            value={formData.${f.name} || ''}
            onChange={(e) => setFormData({ ...formData, ${f.name}: e.target.value })}
            ${f.required !== false ? 'required' : ''}
          />
        </div>`;
  }).join('\n\n');

  const initialState = fields.reduce((acc, f) => {
    acc[f.name] = f.type === 'boolean' || f.type === 'Boolean' ? 'false' : "''";
    return acc;
  }, {});

  return `import { useState } from 'react';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from './ui/Card';

interface ${Name}FormProps {
  item?: {
    id: string;
${fields.map(f => `    ${f.name}?: ${f.type === 'boolean' || f.type === 'Boolean' ? 'boolean' : f.type === 'number' || f.type === 'Int' || f.type === 'Float' ? 'number' : 'string'};`).join('\n')}
  };
}

export default function ${Name}Form({ item }: ${Name}FormProps) {
  const [formData, setFormData] = useState({
${fields.map(f => `    ${f.name}: item?.${f.name} ?? ${f.type === 'boolean' || f.type === 'Boolean' ? 'false' : "''"},`).join('\n')}
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEditing = !!item;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const url = isEditing ? \`/api/${plural}/\${item.id}\` : '/api/${plural}';
      const method = isEditing ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!response.ok) throw new Error('Failed to save');

      window.location.href = '/${plural}';
    } catch (err) {
      setError('Failed to save ${name}. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!confirm('Are you sure you want to delete this ${name}?')) return;

    setIsSubmitting(true);
    try {
      const response = await fetch(\`/api/${plural}/\${item!.id}\`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Failed to delete');

      window.location.href = '/${plural}';
    } catch (err) {
      setError('Failed to delete ${name}. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{isEditing ? 'Edit' : 'New'} ${Name}</CardTitle>
      </CardHeader>
      <CardContent>
        {error && (
          <div className="mb-4 p-3 bg-destructive/10 text-destructive rounded-md text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
${fieldInputs}

          <div className="flex gap-2 pt-4">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create ${Name}'}
            </Button>
            <a href="/${plural}">
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </a>
          </div>
        </form>

        {isEditing && (
          <div className="mt-8 pt-4 border-t">
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              disabled={isSubmitting}
            >
              Delete ${Name}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
`;
}

export default { generate };
