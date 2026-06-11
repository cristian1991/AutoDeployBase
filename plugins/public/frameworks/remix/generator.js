const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
/**
 * Remix Framework Generator
 *
 * Generates Remix applications with React, TypeScript, and Tailwind CSS.
 * Returns array of { path, content } for idempotent generation.
 */

/**
 * Generate Remix application files
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @returns {Array<{path: string, content: string}>}
 */
export async function generate(config, context) {
  const files = [];
  const { projectName, entities = [] } = context;

  // Core Remix files
  files.push(generateViteConfig());
  files.push(generateTailwindConfig());
  files.push(generatePostCSSConfig());
  files.push(generateTSConfig());
  files.push(generateRootTsx(config, projectName));
  files.push(generateIndexRoute(projectName, entities));
  files.push(generateTailwindCSS());
  files.push(generateEnvExample());

  // Utils
  files.push(generateDbServer(config));
  files.push(generateSessionServer());

  // UI Components
  files.push(...generateUIComponents());

  // Generate entity routes and components
  for (const entity of entities) {
    files.push(...generateEntityRoutes(entity, config));
  }

  return files;
}

function generateViteConfig() {
  return {
    path: 'vite.config.ts',
    content: readTemplate('extracted', 'generateViteConfig.tpl')
  };
}

function generateTailwindConfig() {
  return {
    path: 'tailwind.config.ts',
    content: readTemplate('extracted', 'generateTailwindConfig.tpl')
  };
}

function generatePostCSSConfig() {
  return {
    path: 'postcss.config.js',
    content: readTemplate('extracted', 'generatePostCSSConfig.tpl')
  };
}

function generateTSConfig() {
  return {
    path: 'tsconfig.json',
    content: JSON.stringify({
      include: [
        '**/*.ts',
        '**/*.tsx',
        '**/.server/**/*.ts',
        '**/.server/**/*.tsx',
        '**/.client/**/*.ts',
        '**/.client/**/*.tsx'
      ],
      compilerOptions: {
        lib: ['DOM', 'DOM.Iterable', 'ES2022'],
        types: ['@remix-run/node', 'vite/client'],
        isolatedModules: true,
        esModuleInterop: true,
        jsx: 'react-jsx',
        module: 'ESNext',
        moduleResolution: 'Bundler',
        resolveJsonModule: true,
        target: 'ES2022',
        strict: true,
        allowJs: true,
        skipLibCheck: true,
        forceConsistentCasingInFileNames: true,
        baseUrl: '.',
        paths: {
          '~/*': ['./app/*']
        },
        noEmit: true
      }
    }, null, 2)
  };
}

function generateRootTsx(config, projectName) {
  const title = projectName.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  return {
    path: 'app/root.tsx',
    content: readTemplate('extracted', 'generateRootTsx.tpl')
  };
}

function generateIndexRoute(projectName, entities) {
  const title = projectName.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  const entityLinks = entities.map(e => {
    const name = e.name.toLowerCase();
    const plural = name.endsWith('s') ? name : name + 's';
    const displayName = e.name.charAt(0).toUpperCase() + e.name.slice(1);

    return `        <Link
          to="/${plural}"
          className="group rounded-lg border border-transparent px-5 py-4 transition-colors hover:border-gray-300 hover:bg-gray-100 dark:hover:border-gray-700 dark:hover:bg-gray-800"
        >
          <h2 className="mb-3 text-2xl font-semibold">
            ${displayName}s{" "}
            <span className="inline-block transition-transform group-hover:translate-x-1">
              &rarr;
            </span>
          </h2>
          <p className="m-0 max-w-[30ch] text-sm text-muted-foreground">
            Manage ${name} records
          </p>
        </Link>`;
  }).join('\n\n');

  return {
    path: 'app/routes/_index.tsx',
    content: readTemplate('extracted', 'generateIndexRoute.tpl')
  };
}

function generateTailwindCSS() {
  return {
    path: 'app/tailwind.css',
    content: readTemplate('extracted', 'generateTailwindCSS.tpl')
  };
}

function generateEnvExample() {
  return {
    path: '.env.example',
    content: readTemplate('extracted', 'generateEnvExample.tpl')
  };
}

function generateDbServer(config) {
  const database = config.database || 'postgresql';

  if (database === 'mongodb') {
    return {
      path: 'app/utils/db.server.ts',
      content: readTemplate('extracted', 'generateDbServer.tpl')
    };
  }

  // Default: Prisma for SQL databases
  return {
    path: 'app/utils/db.server.ts',
    content: readTemplate('extracted', 'disconnectDB.tpl')
  };
}

function generateSessionServer() {
  return {
    path: 'app/utils/session.server.ts',
    content: readTemplate('extracted', 'generateSessionServer.tpl')
  };
}

function generateUIComponents() {
  return [
    {
      path: 'app/components/ui/button.tsx',
      content: readTemplate('extracted', 'generateUIComponents.tpl')
    },
    {
      path: 'app/components/ui/input.tsx',
      content: readTemplate('extracted', 'generateUIComponents-2.tpl')
    },
    {
      path: 'app/components/ui/card.tsx',
      content: readTemplate('extracted', 'generateUIComponents-3.tpl')
    },
    {
      path: 'app/components/ui/table.tsx',
      content: readTemplate('extracted', 'CardFooter.tpl')
    },
    {
      path: 'app/utils/cn.ts',
      content: readTemplate('extracted', 'TableCell.tpl')
    }
  ];
}

function generateEntityRoutes(entity, config) {
  const files = [];
  const name = entity.name.toLowerCase();
  const plural = name.endsWith('s') ? name : name + 's';
  const Name = entity.name.charAt(0).toUpperCase() + entity.name.slice(1);
  const fields = entity.fields || [];

  // List route (index)
  files.push({
    path: `app/routes/${plural}._index.tsx`,
    content: generateListRoute(entity, Name, plural, name, fields)
  });

  // Detail/Edit route
  files.push({
    path: `app/routes/${plural}.$id.tsx`,
    content: generateDetailRoute(entity, Name, plural, name, fields)
  });

  // New route
  files.push({
    path: `app/routes/${plural}.new.tsx`,
    content: generateNewRoute(entity, Name, plural, name, fields)
  });

  return files;
}

function generateListRoute(entity, Name, plural, name, fields) {
  const displayFields = fields.slice(0, 4);

  return `import type { LoaderFunctionArgs, MetaFunction } from "@remix-run/node";
import { json } from "@remix-run/node";
import { Link, useLoaderData } from "@remix-run/react";
import { db } from "~/utils/db.server";
import { Button } from "~/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";

export const meta: MetaFunction = () => [
  { title: "${Name}s" },
];

export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const page = parseInt(url.searchParams.get("page") || "1");
  const limit = 10;
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    db.${name}.findMany({
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
    }),
    db.${name}.count(),
  ]);

  return json({
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export default function ${Name}List() {
  const { items, pagination } = useLoaderData<typeof loader>();

  return (
    <div className="container mx-auto py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold">${Name}s</h1>
        <Link to="/${plural}/new">
          <Button>Add ${Name}</Button>
        </Link>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
${displayFields.map(f => `              <TableHead>${f.name.charAt(0).toUpperCase() + f.name.slice(1)}</TableHead>`).join('\n')}
              <TableHead className="w-[100px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={${displayFields.length + 1}} className="text-center text-muted-foreground">
                  No ${name}s found.
                </TableCell>
              </TableRow>
            ) : (
              items.map((item) => (
                <TableRow key={item.id}>
${displayFields.map(f => `                  <TableCell>{String(item.${f.name} ?? "")}</TableCell>`).join('\n')}
                  <TableCell>
                    <Link to={\`/${plural}/\${item.id}\`}>
                      <Button variant="ghost" size="sm">
                        Edit
                      </Button>
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-4">
          <Link
            to={\`/${plural}?page=\${pagination.page - 1}\`}
            className={pagination.page <= 1 ? "pointer-events-none opacity-50" : ""}
          >
            <Button variant="outline" size="sm" disabled={pagination.page <= 1}>
              Previous
            </Button>
          </Link>
          <span className="text-sm text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <Link
            to={\`/${plural}?page=\${pagination.page + 1}\`}
            className={pagination.page >= pagination.totalPages ? "pointer-events-none opacity-50" : ""}
          >
            <Button variant="outline" size="sm" disabled={pagination.page >= pagination.totalPages}>
              Next
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}
`;
}

function generateDetailRoute(entity, Name, plural, name, fields) {
  return `import type {
  ActionFunctionArgs,
  LoaderFunctionArgs,
  MetaFunction,
} from "@remix-run/node";
import { json, redirect } from "@remix-run/node";
import { Form, Link, useLoaderData, useNavigation } from "@remix-run/react";
import { db } from "~/utils/db.server";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";

export const meta: MetaFunction<typeof loader> = ({ data }) => [
  { title: data ? \`Edit ${Name}\` : "${Name} Not Found" },
];

export async function loader({ params }: LoaderFunctionArgs) {
  const item = await db.${name}.findUnique({
    where: { id: params.id },
  });

  if (!item) {
    throw new Response("Not Found", { status: 404 });
  }

  return json({ item });
}

export async function action({ request, params }: ActionFunctionArgs) {
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "delete") {
    await db.${name}.delete({
      where: { id: params.id },
    });
    return redirect("/${plural}");
  }

  // Update
  const data: Record<string, any> = {};
${fields.map(f => {
    if (f.type === 'number' || f.type === 'Int' || f.type === 'Float') {
      return `  const ${f.name}Value = formData.get("${f.name}");
  if (${f.name}Value) data.${f.name} = Number(${f.name}Value);`;
    } else if (f.type === 'boolean' || f.type === 'Boolean') {
      return `  data.${f.name} = formData.get("${f.name}") === "on";`;
    } else if (f.type === 'Date' || f.type === 'DateTime') {
      return `  const ${f.name}Value = formData.get("${f.name}");
  if (${f.name}Value) data.${f.name} = new Date(${f.name}Value as string);`;
    } else {
      return `  const ${f.name}Value = formData.get("${f.name}");
  if (${f.name}Value) data.${f.name} = ${f.name}Value as string;`;
    }
  }).join('\n')}

  await db.${name}.update({
    where: { id: params.id },
    data,
  });

  return redirect("/${plural}");
}

export default function ${Name}Detail() {
  const { item } = useLoaderData<typeof loader>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  return (
    <div className="container mx-auto py-8 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Edit ${Name}</CardTitle>
        </CardHeader>
        <CardContent>
          <Form method="post" className="space-y-4">
${fields.map(f => {
    const label = f.name.charAt(0).toUpperCase() + f.name.slice(1);
    if (f.type === 'boolean' || f.type === 'Boolean') {
      return `            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="${f.name}"
                name="${f.name}"
                defaultChecked={item.${f.name}}
                className="h-4 w-4"
              />
              <label htmlFor="${f.name}">${label}</label>
            </div>`;
    }
    const inputType = (f.type === 'number' || f.type === 'Int' || f.type === 'Float') ? 'number'
      : (f.type === 'Date' || f.type === 'DateTime') ? 'datetime-local'
        : 'text';
    return `            <div>
              <label htmlFor="${f.name}" className="block text-sm font-medium mb-1">
                ${label}
              </label>
              <Input
                id="${f.name}"
                name="${f.name}"
                type="${inputType}"
                defaultValue={${inputType === 'datetime-local' ? `item.${f.name} ? new Date(item.${f.name}).toISOString().slice(0, 16) : ""` : `item.${f.name} ?? ""`}}
              />
            </div>`;
  }).join('\n')}

            <div className="flex gap-2 pt-4">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : "Save Changes"}
              </Button>
              <Link to="/${plural}">
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </Link>
            </div>
          </Form>

          <Form method="post" className="mt-8 pt-4 border-t">
            <input type="hidden" name="intent" value="delete" />
            <Button type="submit" variant="destructive" disabled={isSubmitting}>
              Delete ${Name}
            </Button>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
`;
}

function generateNewRoute(entity, Name, plural, name, fields) {
  return `import type { ActionFunctionArgs, MetaFunction } from "@remix-run/node";
import { redirect } from "@remix-run/node";
import { Form, Link, useNavigation } from "@remix-run/react";
import { db } from "~/utils/db.server";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";

export const meta: MetaFunction = () => [
  { title: "New ${Name}" },
];

export async function action({ request }: ActionFunctionArgs) {
  const formData = await request.formData();

  const data: Record<string, any> = {};
${fields.map(f => {
    if (f.type === 'number' || f.type === 'Int' || f.type === 'Float') {
      return `  const ${f.name}Value = formData.get("${f.name}");
  if (${f.name}Value) data.${f.name} = Number(${f.name}Value);`;
    } else if (f.type === 'boolean' || f.type === 'Boolean') {
      return `  data.${f.name} = formData.get("${f.name}") === "on";`;
    } else if (f.type === 'Date' || f.type === 'DateTime') {
      return `  const ${f.name}Value = formData.get("${f.name}");
  if (${f.name}Value) data.${f.name} = new Date(${f.name}Value as string);`;
    } else {
      return `  const ${f.name}Value = formData.get("${f.name}");
  if (${f.name}Value) data.${f.name} = ${f.name}Value as string;`;
    }
  }).join('\n')}

  await db.${name}.create({ data });

  return redirect("/${plural}");
}

export default function New${Name}() {
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  return (
    <div className="container mx-auto py-8 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>New ${Name}</CardTitle>
        </CardHeader>
        <CardContent>
          <Form method="post" className="space-y-4">
${fields.map(f => {
    const label = f.name.charAt(0).toUpperCase() + f.name.slice(1);
    if (f.type === 'boolean' || f.type === 'Boolean') {
      return `            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="${f.name}"
                name="${f.name}"
                className="h-4 w-4"
              />
              <label htmlFor="${f.name}">${label}</label>
            </div>`;
    }
    const inputType = (f.type === 'number' || f.type === 'Int' || f.type === 'Float') ? 'number'
      : (f.type === 'Date' || f.type === 'DateTime') ? 'datetime-local'
        : 'text';
    const required = f.required !== false ? 'required' : '';
    return `            <div>
              <label htmlFor="${f.name}" className="block text-sm font-medium mb-1">
                ${label}${f.required !== false ? ' *' : ''}
              </label>
              <Input
                id="${f.name}"
                name="${f.name}"
                type="${inputType}"
                ${required}
              />
            </div>`;
  }).join('\n')}

            <div className="flex gap-2 pt-4">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Creating..." : "Create ${Name}"}
              </Button>
              <Link to="/${plural}">
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </Link>
            </div>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
`;
}

export default { generate };
