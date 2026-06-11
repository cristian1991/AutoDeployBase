/**
 * Next.js Framework Patterns
 *
 * Defines patterns for Next.js App Router projects:
 * - Provider registration in layout.tsx
 * - API routes in app/api/
 * - Component structure
 * - CSS patterns
 */

export const nextPatterns = {
  name: 'next',
  displayName: 'Next.js',
  mitosisTarget: 'react',

  // File extensions
  extensions: {
    component: '.tsx',
    page: '.tsx',
    api: '.ts',
    style: '.css',
    module: '.module.css'
  },

  // Directory structure
  directories: {
    app: 'app',
    api: 'app/api',
    components: 'components',
    lib: 'lib',
    hooks: 'hooks',
    styles: 'styles',
    public: 'public'
  },

  // Provider wrapper pattern for layout.tsx
  providerWrapper: {
    // Import statement template
    import: (name, path) => `import { ${name} } from '${path}';`,

    // Wrapper template - wraps children in provider
    wrapper: (name, props = {}) => {
      const propsStr = Object.entries(props)
        .map(([k, v]) => `${k}={${JSON.stringify(v)}}`)
        .join(' ');
      return `<${name}${propsStr ? ' ' + propsStr : ''}>{children}</${name}>`;
    },

    // Full layout.tsx template
    layoutTemplate: (providers, metadata = {}) =>
      `
import type { Metadata } from 'next';
${providers.map(p => p.import).join('\n')}

export const metadata: Metadata = {
  title: '${metadata.title || 'App'}',
  description: '${metadata.description || ''}',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        ${providers.map(p => p.open).join('\n        ')}
          {children}
        ${providers
    .map(p => p.close)
    .reverse()
    .join('\n        ')}
      </body>
    </html>
  );
}
`.trim()
  },

  // API route patterns
  apiRoute: {
    // Route file path template
    path: routePath => `app/api${routePath}/route.ts`,

    // Route handler template
    template: handlers =>
      `
import { NextRequest, NextResponse } from 'next/server';

${
  handlers.GET
    ? `
export async function GET(request: NextRequest) {
  ${handlers.GET}
}
`
    : ''
}
${
  handlers.POST
    ? `
export async function POST(request: NextRequest) {
  ${handlers.POST}
}
`
    : ''
}
${
  handlers.PUT
    ? `
export async function PUT(request: NextRequest) {
  ${handlers.PUT}
}
`
    : ''
}
${
  handlers.DELETE
    ? `
export async function DELETE(request: NextRequest) {
  ${handlers.DELETE}
}
`
    : ''
}
`.trim(),

    // Dynamic route parameter syntax
    dynamicParam: name => `[${name}]`,

    // Catch-all route syntax
    catchAll: name => `[...${name}]`
  },

  // Component patterns
  component: {
    // Client component directive
    clientDirective: "'use client';",

    // Server component (default, no directive needed)
    serverDirective: '',

    // Component template
    template: (name, isClient, content) =>
      `
${isClient ? "'use client';\n\n" : ''}${content}

export default ${name};
`.trim(),

    // Export pattern
    namedExport: (name, path) => `export { ${name} } from '${path}';`,
    defaultExport: (name, path) => `export { default as ${name} } from '${path}';`
  },

  // Style patterns
  styles: {
    // CSS Module import
    moduleImport: path => `import styles from '${path}';`,

    // Global CSS import (in layout)
    globalImport: path => `import '${path}';`,

    // Tailwind class pattern
    tailwindClass: classes => `className="${classes}"`,

    // CSS-in-JS (styled-jsx)
    styledJsx: css => `<style jsx>{\`${css}\`}</style>`
  },

  // Hook patterns
  hooks: {
    // State hook
    useState: (name, initial) =>
      `const [${name}, set${name.charAt(0).toUpperCase() + name.slice(1)}] = useState(${JSON.stringify(initial)});`,

    // Effect hook
    useEffect: (deps, body) => `useEffect(() => { ${body} }, [${deps.join(', ')}]);`,

    // Custom hook file template
    template: (name, content) =>
      `
'use client';

import { useState, useEffect, useCallback } from 'react';

${content}

export default ${name};
`.trim()
  },

  // Import helpers
  imports: {
    // React imports
    react: 'import React from \'react\';',
    reactHooks: 'import { useState, useEffect, useCallback, useMemo } from \'react\';',

    // Next.js imports
    navigation: 'import { useRouter, usePathname, useSearchParams } from \'next/navigation\';',
    link: 'import Link from \'next/link\';',
    image: 'import Image from \'next/image\';',

    // Common library paths
    prisma: 'import { prisma } from \'@/lib/prisma\';',
    auth: 'import { getServerSession } from \'next-auth\';'
  },

  // Config files
  config: {
    // next.config.js additions
    nextConfig: additions =>
      `
/** @type {import('next').NextConfig} */
const nextConfig = {
  ${Object.entries(additions)
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join(',\n  ')}
};

module.exports = nextConfig;
`.trim()
  },

  // File generation helpers
  generate: {
    // Generate a page file
    page: (route, content, isClient = false) => ({
      path: `app${route}/page.tsx`,
      content: `${isClient ? "'use client';\n\n" : ''}${content}`
    }),

    // Generate a layout file
    layout: (route, content) => ({
      path: `app${route}/layout.tsx`,
      content
    }),

    // Generate an API route
    api: (route, content) => ({
      path: `app/api${route}/route.ts`,
      content
    }),

    // Generate a component
    component: (name, content, subdir = '') => ({
      path: `components${subdir ? '/' + subdir : ''}/${name}.tsx`,
      content
    }),

    // Generate a hook
    hook: (name, content) => ({
      path: `hooks/${name}.ts`,
      content
    }),

    // Generate a lib file
    lib: (name, content, subdir = '') => ({
      path: `lib${subdir ? '/' + subdir : ''}/${name}.ts`,
      content
    })
  }
};

export default nextPatterns;
