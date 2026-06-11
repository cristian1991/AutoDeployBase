const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
/**
 * SvelteKit Framework Generator
 *
 * Generates SvelteKit applications with Svelte 5, TypeScript, and Tailwind CSS.
 * Returns array of { path, content } for idempotent generation.
 */

/**
 * Generate SvelteKit application files
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @returns {Array<{path: string, content: string}>}
 */
export async function generate(config, context) {
  const files = [];
  const { projectName, entities = [] } = context;

  // Core SvelteKit files
  files.push(generateSvelteConfig());
  files.push(generateViteConfig());
  files.push(generateTailwindConfig());
  files.push(generatePostCSSConfig());
  files.push(generateTSConfig());
  files.push(generateAppHTML(projectName));
  files.push(generateRootLayout(projectName));
  files.push(generateIndexPage(projectName, entities));
  files.push(generateGlobalCSS());
  files.push(generateAppDTS());

  // Lib utilities
  files.push(generateAPIClient());
  files.push(generatePrismaClient());

  // UI Components
  files.push(...generateUIComponents());

  // Generate entity pages and API routes
  for (const entity of entities) {
    files.push(...generateEntityFiles(entity, config));
    files.push(...generateEntityAPIRoutes(entity));
  }

  return files;
}

function generateSvelteConfig() {
  return {
    path: 'svelte.config.js',
    content: readTemplate('extracted', 'generateSvelteConfig.tpl')
  };
}

function generateViteConfig() {
  return {
    path: 'vite.config.ts',
    content: readTemplate('extracted', 'generateViteConfig.tpl')
  };
}

function generateTailwindConfig() {
  return {
    path: 'tailwind.config.js',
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
      extends: './.svelte-kit/tsconfig.json',
      compilerOptions: {
        allowJs: true,
        checkJs: true,
        esModuleInterop: true,
        forceConsistentCasingInFileNames: true,
        resolveJsonModule: true,
        skipLibCheck: true,
        sourceMap: true,
        strict: true,
        moduleResolution: 'bundler'
      }
    }, null, 2)
  };
}

function generateAppHTML(projectName) {
  const title = projectName.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  return {
    path: 'src/app.html',
    content: readTemplate('extracted', 'generateAppHTML.tpl')
  };
}

function generateRootLayout(projectName) {
  const title = projectName.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  return {
    path: 'src/routes/+layout.svelte',
    content: readTemplate('extracted', 'generateRootLayout.tpl')
  };
}

function generateIndexPage(projectName, entities) {
  const title = projectName.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  const entityLinks = entities.map(e => {
    const name = e.name.toLowerCase();
    const plural = name.endsWith('s') ? name : name + 's';
    return `      <a
        href="/${plural}"
        class="group rounded-lg border border-transparent px-5 py-4 transition-colors hover:border-gray-300 hover:bg-gray-100"
      >
        <h2 class="mb-3 text-2xl font-semibold">
          ${e.name}s
          <span class="inline-block transition-transform group-hover:translate-x-1">
            &rarr;
          </span>
        </h2>
        <p class="m-0 max-w-[30ch] text-sm opacity-50">
          Manage ${name} records
        </p>
      </a>`;
  }).join('\n\n');

  return {
    path: 'src/routes/+page.svelte',
    content: readTemplate('extracted', 'generateIndexPage.tpl')
  };
}

function generateGlobalCSS() {
  return {
    path: 'src/app.css',
    content: readTemplate('extracted', 'generateGlobalCSS.tpl')
  };
}

function generateAppDTS() {
  return {
    path: 'src/app.d.ts',
    content: readTemplate('extracted', 'generateAppDTS.tpl')
  };
}

function generateAPIClient() {
  return {
    path: 'src/lib/api.ts',
    content: readTemplate('extracted', 'generateAPIClient.tpl')
  };
}

function generatePrismaClient() {
  return {
    path: 'src/lib/server/prisma.ts',
    content: readTemplate('extracted', 'generatePrismaClient.tpl')
  };
}

function generateUIComponents() {
  return [
    {
      path: 'src/lib/components/ui/Button.svelte',
      content: readTemplate('extracted', 'generateUIComponents.tpl')
    },
    {
      path: 'src/lib/components/ui/Input.svelte',
      content: readTemplate('extracted', 'generateUIComponents-2.tpl')
    },
    {
      path: 'src/lib/components/ui/Card.svelte',
      content: readTemplate('extracted', 'generateUIComponents-3.tpl')
    },
    {
      path: 'src/lib/components/ui/CardHeader.svelte',
      content: readTemplate('extracted', 'generateUIComponents-4.tpl')
    },
    {
      path: 'src/lib/components/ui/CardTitle.svelte',
      content: readTemplate('extracted', 'generateUIComponents-5.tpl')
    },
    {
      path: 'src/lib/components/ui/CardContent.svelte',
      content: readTemplate('extracted', 'generateUIComponents-6.tpl')
    },
    {
      path: 'src/lib/components/ui/Table.svelte',
      content: readTemplate('extracted', 'generateUIComponents-7.tpl')
    },
    {
      path: 'src/lib/components/ui/index.ts',
      content: readTemplate('extracted', 'generateUIComponents-8.tpl')
    }
  ];
}

function generateEntityFiles(entity, config) {
  const files = [];
  const name = entity.name;
  const nameLower = name.toLowerCase();
  const plural = nameLower.endsWith('s') ? nameLower : nameLower + 's';
  const fields = entity.fields || [];

  // List page
  files.push({
    path: `src/routes/${plural}/+page.svelte`,
    content: readTemplate('extracted', 'generateEntityFiles.tpl')
  });

  // List page server
  files.push({
    path: `src/routes/${plural}/+page.server.ts`,
    content: readTemplate('extracted', 'generateEntityFiles-2.tpl')
  });

  // Create page
  files.push({
    path: `src/routes/${plural}/new/+page.svelte`,
    content: readTemplate('extracted', 'generateEntityFiles-3.tpl')
  });

  // Detail/Edit page
  files.push({
    path: `src/routes/${plural}/[id]/+page.svelte`,
    content: readTemplate('extracted', 'handleSubmit.tpl')
  });

  // Detail page server
  files.push({
    path: `src/routes/${plural}/[id]/+page.server.ts`,
    content: readTemplate('extracted', 'handleDelete.tpl')
  });

  return files;
}

function generateEntityAPIRoutes(entity) {
  const files = [];
  const name = entity.name;
  const nameLower = name.toLowerCase();
  const plural = nameLower.endsWith('s') ? nameLower : nameLower + 's';

  // List and Create route
  files.push({
    path: `src/routes/api/${plural}/+server.ts`,
    content: readTemplate('extracted', 'generateEntityAPIRoutes.tpl')
  });

  // Single item routes
  files.push({
    path: `src/routes/api/${plural}/[id]/+server.ts`,
    content: readTemplate('extracted', 'generateEntityAPIRoutes-2.tpl')
  });

  return files;
}

// Helper functions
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
    'json': 'unknown'
  };
  return typeMap[type?.toLowerCase()] || 'string';
}

function getDefaultValue(type) {
  const defaults = {
    'string': "''",
    'text': "''",
    'int': '0',
    'integer': '0',
    'float': '0',
    'decimal': '0',
    'boolean': 'false',
    'bool': 'false',
    'date': "''",
    'datetime': "''",
    'json': '{}'
  };
  return defaults[type?.toLowerCase()] || "''";
}

function getInputType(type) {
  const inputTypes = {
    'string': 'text',
    'text': 'text',
    'int': 'number',
    'integer': 'number',
    'float': 'number',
    'decimal': 'number',
    'boolean': 'checkbox',
    'bool': 'checkbox',
    'date': 'date',
    'datetime': 'datetime-local'
  };
  return inputTypes[type?.toLowerCase()] || 'text';
}

export default generate;
