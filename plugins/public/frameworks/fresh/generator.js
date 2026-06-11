const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
/**
 * Fresh (Deno) Framework Generator
 *
 * Generates a Fresh project structure with islands architecture.
 * Fresh is the next-gen web framework for Deno.
 * Returns array of { path, content } for idempotent generation.
 */

/**
 * Generate Fresh project files
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @returns {Array<{path: string, content: string}>}
 */
export async function generate(config, context) {
  const files = [];
  const { projectName, entities = [], features = {} } = context;

  // Core configuration files
  files.push(generateDenoJson(projectName));
  files.push(generateFreshConfig());
  files.push(generateDevTs());
  files.push(generateMainTs());
  files.push(generateImportMap());

  // Routes
  files.push(generateIndexRoute(projectName));
  files.push(generateLayoutRoute());
  files.push(generateApiHealthRoute());
  files.push(generateErrorRoute());

  // Islands (interactive components)
  files.push(generateCounterIsland());

  // Components
  files.push(generateButtonComponent());
  files.push(generateInputComponent());
  files.push(generateCardComponent());

  // Styles
  files.push(generateTailwindConfig());
  files.push(generateGlobalStyles());

  // Utilities
  files.push(generateDbClient());

  // Entity-specific files
  for (const entity of entities) {
    files.push(...generateEntityFiles(entity));
  }

  // Static files
  files.push(generateFavicon());

  return files;
}

function generateDenoJson(projectName) {
  return {
    path: 'deno.json',
    content: JSON.stringify({
      lock: false,
      tasks: {
        check: 'deno fmt --check && deno lint && deno check **/*.ts && deno check **/*.tsx',
        cli: "echo \"import '\\$fresh/src/dev/cli.ts'\" | deno run --unstable -A -",
        manifest: 'deno task cli manifest $(pwd)',
        start: 'deno run -A --watch=static/,routes/ dev.ts',
        build: 'deno run -A dev.ts build',
        preview: 'deno run -A main.ts',
        update: 'deno run -A -r https://fresh.deno.dev/update .'
      },
      lint: {
        rules: {
          tags: ['fresh', 'recommended']
        }
      },
      exclude: ['**/_fresh/*'],
      imports: {
        '$fresh/': 'https://deno.land/x/fresh@1.6.8/',
        'preact': 'https://esm.sh/preact@10.19.6',
        'preact/': 'https://esm.sh/preact@10.19.6/',
        '@preact/signals': 'https://esm.sh/*@preact/signals@1.2.2',
        '@preact/signals-core': 'https://esm.sh/*@preact/signals-core@1.5.1',
        '$std/': 'https://deno.land/std@0.216.0/',
        '@/': './',
        'tailwindcss': 'npm:tailwindcss@3.4.1',
        'tailwindcss/': 'npm:/tailwindcss@3.4.1/',
        'tailwindcss/plugin': 'npm:/tailwindcss@3.4.1/plugin.js'
      },
      compilerOptions: {
        jsx: 'react-jsx',
        jsxImportSource: 'preact'
      },
      nodeModulesDir: true,
      name: projectName,
      version: '0.1.0'
    }, null, 2)
  };
}

function generateFreshConfig() {
  return {
    path: 'fresh.config.ts',
    content: readTemplate('extracted', 'generateFreshConfig.tpl')
  };
}

function generateDevTs() {
  return {
    path: 'dev.ts',
    content: readTemplate('extracted', 'generateDevTs.tpl')
  };
}

function generateMainTs() {
  return {
    path: 'main.ts',
    content: readTemplate('extracted', 'generateMainTs.tpl')
  };
}

function generateImportMap() {
  return {
    path: 'import_map.json',
    content: JSON.stringify({
      imports: {
        '$fresh/': 'https://deno.land/x/fresh@1.6.8/',
        'preact': 'https://esm.sh/preact@10.19.6',
        'preact/': 'https://esm.sh/preact@10.19.6/',
        '@preact/signals': 'https://esm.sh/*@preact/signals@1.2.2',
        '@preact/signals-core': 'https://esm.sh/*@preact/signals-core@1.5.1'
      }
    }, null, 2)
  };
}

function generateIndexRoute(projectName) {
  const titleCase = projectName.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  return {
    path: 'routes/index.tsx',
    content: readTemplate('extracted', 'generateIndexRoute.tpl')
  };
}

function generateLayoutRoute() {
  return {
    path: 'routes/_layout.tsx',
    content: readTemplate('extracted', 'generateLayoutRoute.tpl')
  };
}

function generateApiHealthRoute() {
  return {
    path: 'routes/api/health.ts',
    content: readTemplate('extracted', 'generateApiHealthRoute.tpl')
  };
}

function generateErrorRoute() {
  return {
    path: 'routes/_500.tsx',
    content: readTemplate('extracted', 'generateErrorRoute.tpl')
  };
}

function generateCounterIsland() {
  return {
    path: 'islands/Counter.tsx',
    content: readTemplate('extracted', 'generateCounterIsland.tpl')
  };
}

function generateButtonComponent() {
  return {
    path: 'components/Button.tsx',
    content: readTemplate('extracted', 'generateButtonComponent.tpl')
  };
}

function generateInputComponent() {
  return {
    path: 'components/Input.tsx',
    content: readTemplate('extracted', 'generateInputComponent.tpl')
  };
}

function generateCardComponent() {
  return {
    path: 'components/Card.tsx',
    content: readTemplate('extracted', 'generateCardComponent.tpl')
  };
}

function generateTailwindConfig() {
  return {
    path: 'tailwind.config.ts',
    content: readTemplate('extracted', 'generateTailwindConfig.tpl')
  };
}

function generateGlobalStyles() {
  return {
    path: 'static/styles.css',
    content: readTemplate('extracted', 'generateGlobalStyles.tpl')
  };
}

function generateDbClient() {
  return {
    path: 'lib/db.ts',
    content: readTemplate('extracted', 'generateDbClient.tpl')
  };
}

function generateEntityFiles(entity) {
  const files = [];
  const name = entity.name;
  const nameLower = name.toLowerCase();
  const plural = nameLower.endsWith('s') ? nameLower : nameLower + 's';
  const fields = entity.fields || [];

  // API routes
  files.push({
    path: `routes/api/${plural}/index.ts`,
    content: readTemplate('extracted', 'generateEntityFiles.tpl')
  });

  // Single item API route
  files.push({
    path: `routes/api/${plural}/[id].ts`,
    content: readTemplate('extracted', 'generateEntityFiles-2.tpl')
  });

  // List page
  files.push({
    path: `routes/${plural}/index.tsx`,
    content: readTemplate('extracted', 'generateEntityFiles-3.tpl')
  });

  return files;
}

function mapFieldTypeToTS(type) {
  const typeMap = {
    'string': 'string',
    'text': 'string',
    'int': 'number',
    'integer': 'number',
    'float': 'number',
    'decimal': 'number',
    'boolean': 'boolean',
    'bool': 'boolean',
    'date': 'string',
    'datetime': 'string',
    'json': 'Record<string, unknown>',
    'email': 'string',
    'url': 'string'
  };
  return typeMap[type?.toLowerCase()] || 'string';
}

function generateFavicon() {
  // Simple SVG logo
  return {
    path: 'static/cn_logo.svg',
    content: readTemplate('extracted', 'generateFavicon.tpl')
  };
}

export default generate;
