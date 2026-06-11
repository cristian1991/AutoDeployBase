/**
 * Remix Framework Patterns
 *
 * Defines patterns for Remix projects:
 * - Route structure (routes/)
 * - Loaders and Actions
 * - Resource routes for API
 * - Component patterns
 */

export const remixPatterns = {
  name: 'remix',
  displayName: 'Remix',
  mitosisTarget: 'react',

  // File extensions
  extensions: {
    component: '.tsx',
    page: '.tsx',
    api: '.ts',
    style: '.css'
  },

  // Directory structure
  directories: {
    app: 'app',
    routes: 'app/routes',
    components: 'app/components',
    lib: 'app/lib',
    styles: 'app/styles',
    public: 'public'
  },

  // Route patterns
  route: {
    // Route file template with loader
    template: content =>
      `
import type { LoaderFunctionArgs, ActionFunctionArgs, MetaFunction } from '@remix-run/node';
import { json } from '@remix-run/node';
import { useLoaderData, useActionData } from '@remix-run/react';

${content.imports || ''}

${
  content.meta
    ? `
export const meta: MetaFunction = () => {
  return [
    { title: '${content.meta.title || ''}' },
    { name: 'description', content: '${content.meta.description || ''}' },
  ];
};
`
    : ''
}

${
  content.loader
    ? `
export async function loader({ request, params }: LoaderFunctionArgs) {
  ${content.loader}
}
`
    : ''
}

${
  content.action
    ? `
export async function action({ request, params }: ActionFunctionArgs) {
  ${content.action}
}
`
    : ''
}

export default function ${content.name || 'Route'}() {
  ${content.loaderData ? 'const data = useLoaderData<typeof loader>();' : ''}
  ${content.actionData ? 'const actionData = useActionData<typeof action>();' : ''}
  
  ${content.component}
}
`.trim(),

    // Path (Remix v2 flat routes)
    path: route => {
      // Convert /users/[id] to users.$id.tsx
      const flatRoute = route
        .replace(/^\//, '')
        .replace(/\//g, '.')
        .replace(/\[(\w+)\]/g, '$$$1');
      return `app/routes/${flatRoute || '_index'}.tsx`;
    },

    // Dynamic route parameter syntax
    dynamicParam: _name => `$${_name}`,

    // Catch-all route syntax
    catchAll: _name => '$.tsx'
  },

  // Resource route patterns (API-like routes)
  resourceRoute: {
    // Resource route template
    template: handlers =>
      `
import type { LoaderFunctionArgs, ActionFunctionArgs } from '@remix-run/node';
import { json } from '@remix-run/node';

${
  handlers.loader
    ? `
export async function loader({ request, params }: LoaderFunctionArgs) {
  ${handlers.loader}
}
`
    : ''
}

${
  handlers.action
    ? `
export async function action({ request, params }: ActionFunctionArgs) {
  const method = request.method;
  
  ${
  handlers.POST
    ? `
  if (method === 'POST') {
    const formData = await request.formData();
    ${handlers.POST}
  }
  `
    : ''
}
  ${
  handlers.PUT
    ? `
  if (method === 'PUT') {
    const formData = await request.formData();
    ${handlers.PUT}
  }
  `
    : ''
}
  ${
  handlers.DELETE
    ? `
  if (method === 'DELETE') {
    ${handlers.DELETE}
  }
  `
    : ''
}
  
  return json({ error: 'Method not allowed' }, { status: 405 });
}
`
    : ''
}
`.trim(),

    // Path for resource routes
    path: route => {
      const flatRoute = route
        .replace(/^\/api\//, '')
        .replace(/^\//, '')
        .replace(/\//g, '.')
        .replace(/\[(\w+)\]/g, '$$$1');
      return `app/routes/api.${flatRoute}.ts`;
    }
  },

  // Root layout patterns
  root: {
    // Root layout template
    template: content =>
      `
import type { LinksFunction, LoaderFunctionArgs } from '@remix-run/node';
import {
  Links,
  LiveReload,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from '@remix-run/react';

${content.imports || ''}

${
  content.links
    ? `
export const links: LinksFunction = () => [
  ${content.links.map(l => `{ rel: '${l.rel}', href: '${l.href}' }`).join(',\n  ')}
];
`
    : ''
}

${
  content.loader
    ? `
export async function loader({ request }: LoaderFunctionArgs) {
  ${content.loader}
}
`
    : ''
}

export default function App() {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        ${
  content.providers
    ?.map(
      p =>
        `<${p.name}${
          p.props
            ? ' ' +
                      Object.entries(p.props)
                        .map(([k, v]) => `${k}={${JSON.stringify(v)}}`)
                        .join(' ')
            : ''
        }>`
    )
    .join('\n        ') || ''
}
          <Outlet />
        ${
  content.providers
    ?.map(p => `</${p.name}>`)
    .reverse()
    .join('\n        ') || ''
}
        <ScrollRestoration />
        <Scripts />
        <LiveReload />
      </body>
    </html>
  );
}
`.trim()
  },

  // Component patterns
  component: {
    // Component template
    template: (name, content) =>
      `
${content.imports || ''}

interface ${name}Props {
  ${
  content.props
    ? Object.entries(content.props)
      .map(([k, v]) => `${k}: ${v};`)
      .join('\n  ')
    : ''
}
}

export function ${name}({ ${content.props ? Object.keys(content.props).join(', ') : ''} }: ${name}Props) {
  ${content.body}
}

export default ${name};
`.trim(),

    // Path
    path: (name, subdir = '') => `app/components${subdir ? '/' + subdir : ''}/${name}.tsx`
  },

  // Form patterns
  form: {
    // Form component template
    template: (action, method, content) =>
      `
import { Form, useNavigation } from '@remix-run/react';

${content}
`.trim(),

    // Fetcher pattern
    fetcher: content =>
      `
import { useFetcher } from '@remix-run/react';

const fetcher = useFetcher();

${content}
`.trim()
  },

  // Import helpers
  imports: {
    // React imports
    react: 'import { useState, useEffect, useCallback } from \'react\';',

    // Remix imports
    remix: 'import { json, redirect } from \'@remix-run/node\';',
    remixReact: 'import { Link, useLoaderData, useActionData, Form } from \'@remix-run/react\';',

    // Common patterns
    prisma: 'import { prisma } from \'~/lib/prisma.server\';',
    auth: 'import { requireAuth } from \'~/lib/auth.server\';'
  },

  // Session/Auth patterns
  session: {
    // Session helper template
    template: () =>
      `
import { createCookieSessionStorage, redirect } from '@remix-run/node';

const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret) {
  throw new Error('SESSION_SECRET must be set');
}

const storage = createCookieSessionStorage({
  cookie: {
    name: '__session',
    secure: process.env.NODE_ENV === 'production',
    secrets: [sessionSecret],
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
    httpOnly: true,
  },
});

export async function getSession(request: Request) {
  return storage.getSession(request.headers.get('Cookie'));
}

export async function commitSession(session: any) {
  return storage.commitSession(session);
}

export async function destroySession(session: any) {
  return storage.destroySession(session);
}
`.trim()
  },

  // File generation helpers
  generate: {
    // Generate a route
    route: (route, content) => {
      const flatRoute = route
        .replace(/^\//, '')
        .replace(/\//g, '.')
        .replace(/\[(\w+)\]/g, '$$$1');
      return {
        path: `app/routes/${flatRoute || '_index'}.tsx`,
        content
      };
    },

    // Generate an API route
    api: (route, content) => {
      const flatRoute = route
        .replace(/^\//, '')
        .replace(/\//g, '.')
        .replace(/\[(\w+)\]/g, '$$$1');
      return {
        path: `app/routes/api.${flatRoute}.ts`,
        content
      };
    },

    // Generate a component
    component: (name, content, subdir = '') => ({
      path: `app/components${subdir ? '/' + subdir : ''}/${name}.tsx`,
      content
    }),

    // Generate a lib file
    lib: (name, content, server = false) => ({
      path: `app/lib/${name}${server ? '.server' : ''}.ts`,
      content
    })
  }
};

export default remixPatterns;
