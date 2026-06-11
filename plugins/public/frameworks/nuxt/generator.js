const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
/**
 * Nuxt 3 Framework Generator
 *
 * Generates Nuxt 3 applications with Vue 3, TypeScript, and Tailwind CSS.
 * Returns array of { path, content } for idempotent generation.
 */

/**
 * Generate Nuxt 3 application files
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @returns {Array<{path: string, content: string}>}
 */
export async function generate(config, context) {
  const files = [];
  const { projectName, entities = [] } = context;

  // Core Nuxt files
  files.push(generateNuxtConfig(config));
  files.push(generateTailwindConfig());
  files.push(generatePostCSSConfig());
  files.push(generateTSConfig());
  files.push(generateAppVue(projectName));
  files.push(generateDefaultLayout(projectName));
  files.push(generateIndexPage(projectName, entities));
  files.push(generateGlobalCSS());

  // Composables
  files.push(generateAPIComposable());
  files.push(generateUseAsyncDataWrapper());

  // UI Components
  files.push(...generateUIComponents());

  // Pinia stores
  files.push(generateBaseStore());

  // Generate entity pages, components, and API routes
  for (const entity of entities) {
    files.push(...generateEntityFiles(entity, config));
    files.push(...generateEntityAPIRoutes(entity));
  }

  return files;
}

function generateNuxtConfig(config) {
  return {
    path: 'nuxt.config.ts',
    content: readTemplate('extracted', 'generateNuxtConfig.tpl')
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
      extends: './.nuxt/tsconfig.json',
      compilerOptions: {
        strict: true,
        types: ['@pinia/nuxt']
      }
    }, null, 2)
  };
}

function generateAppVue(projectName) {
  return {
    path: 'app.vue',
    content: `<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
`
  };
}

function generateDefaultLayout(projectName) {
  const title = projectName.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  return {
    path: 'layouts/default.vue',
    content: readTemplate('extracted', 'generateDefaultLayout.tpl')
  };
}

function generateIndexPage(projectName, entities) {
  const title = projectName.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  const entityLinks = entities.map(e => {
    const name = e.name.toLowerCase();
    const plural = name.endsWith('s') ? name : name + 's';
    return `        <NuxtLink
          to="/${plural}"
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
        </NuxtLink>`;
  }).join('\n\n');

  return {
    path: 'pages/index.vue',
    content: readTemplate('extracted', 'generateIndexPage.tpl')
  };
}

function generateGlobalCSS() {
  return {
    path: 'assets/css/main.css',
    content: readTemplate('extracted', 'generateGlobalCSS.tpl')
  };
}

function generateAPIComposable() {
  return {
    path: 'composables/useApi.ts',
    content: readTemplate('extracted', 'generateAPIComposable.tpl')
  };
}

function generateUseAsyncDataWrapper() {
  return {
    path: 'composables/useFetchData.ts',
    content: readTemplate('extracted', 'generateUseAsyncDataWrapper.tpl')
  };
}

function generateUIComponents() {
  return [
    {
      path: 'components/ui/Button.vue',
      content: readTemplate('extracted', 'generateUIComponents.tpl')
    },
    {
      path: 'components/ui/Input.vue',
      content: readTemplate('extracted', 'generateUIComponents-2.tpl')
    },
    {
      path: 'components/ui/Card.vue',
      content: readTemplate('extracted', 'generateUIComponents-3.tpl')
    },
    {
      path: 'components/ui/CardHeader.vue',
      content: readTemplate('extracted', 'generateUIComponents-4.tpl')
    },
    {
      path: 'components/ui/CardTitle.vue',
      content: readTemplate('extracted', 'generateUIComponents-5.tpl')
    },
    {
      path: 'components/ui/CardContent.vue',
      content: `<template>
  <div class="p-6 pt-0">
    <slot />
  </div>
</template>
`
    },
    {
      path: 'components/ui/Table.vue',
      content: readTemplate('extracted', 'generateUIComponents-6.tpl')
    }
  ];
}

function generateBaseStore() {
  return {
    path: 'stores/app.ts',
    content: readTemplate('extracted', 'generateBaseStore.tpl')
  };
}

function generateEntityFiles(entity, config) {
  const files = [];
  const name = entity.name;
  const nameLower = name.toLowerCase();
  const plural = nameLower.endsWith('s') ? nameLower : nameLower + 's';
  const fields = entity.fields || [];

  // List page
  files.push({
    path: `pages/${plural}/index.vue`,
    content: readTemplate('extracted', 'generateEntityFiles.tpl')
  });

  // Create page
  files.push({
    path: `pages/${plural}/new.vue`,
    content: readTemplate('extracted', 'generateEntityFiles-2.tpl')
  });

  // Detail/Edit page
  files.push({
    path: `pages/${plural}/[id].vue`,
    content: readTemplate('extracted', 'handleSubmit.tpl')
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
    path: `server/api/${plural}/index.ts`,
    content: readTemplate('extracted', 'generateEntityAPIRoutes.tpl')
  });

  // Single item routes
  files.push({
    path: `server/api/${plural}/[id].ts`,
    content: readTemplate('extracted', 'generateEntityAPIRoutes-2.tpl')
  });

  // Prisma utility
  files.push({
    path: 'server/utils/prisma.ts',
    content: readTemplate('extracted', 'generateEntityAPIRoutes-3.tpl')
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
