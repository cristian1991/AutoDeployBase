const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

function renderTemplate(templateName, replacements = {}) {
  let content = readTemplate('extracted', templateName);
  for (const [key, value] of Object.entries(replacements)) {
    const token = '${' + key + '}';
    content = content.split(token).join(String(value));
  }
  return content;
}

function formatProjectTitle(projectName) {
  return projectName.split('-').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
/**
 * Next.js Framework Generator
 *
 * Generates Next.js App Router applications.
 * Returns array of { path, content } for idempotent generation.
 */

/**
 * Generate Next.js application files
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @returns {Array<{path: string, content: string}>}
 */
export async function generate(config, context) {
  const files = [];
  const { projectName, entities = [] } = context;

  // Core Next.js files
  files.push(generatePackageJson(projectName));
  files.push(generateEslintConfig());
  files.push(generateNextConfig(config));
  files.push(generateTailwindConfig());
  files.push(generatePostCSSConfig());
  files.push(generateTSConfig());
  files.push(generateNextEnvDts());
  files.push(generateGlobalCSS());
  files.push(generateLayout(projectName));
  files.push(generateProviders());
  files.push(generateHomePage(projectName, entities));
  files.push(generatePrismaStub());

  // UI Components
  files.push(...generateUIComponents());

  // Lib utilities
  files.push(generateUtils());
  files.push(generateAPIClient());

  // Generate entity pages and components
  for (const entity of entities) {
    files.push(...generateEntityFiles(entity, config));
  }

  // Generate API routes for entities
  for (const entity of entities) {
    files.push(...generateEntityAPIRoutes(entity));
  }

  return files;
}

function generatePackageJson(projectName) {
  const packageJson = {
    name: projectName,
    private: true,
    version: '0.1.0',
    scripts: {
      dev: 'next dev',
      lint: 'eslint .',
      build: 'next build',
      start: 'next start',
      typecheck: 'tsc --noEmit'
    },
    dependencies: {
      '@tanstack/react-query': '^5.24.0',
      'class-variance-authority': '^0.7.1',
      'clsx': '^2.1.0',
      'next': '^15.5.10',
      'react': '^18.2.0',
      'react-dom': '^18.2.0',
      'tailwind-merge': '^2.2.0'
    },
    devDependencies: {
      '@eslint/eslintrc': '^3.3.1',
      '@types/node': '^24.5.2',
      '@types/react': '^18.2.0',
      '@types/react-dom': '^18.2.0',
      'autoprefixer': '^10.4.0',
      'eslint': '^9.39.1',
      'eslint-config-next': '^15.5.12',
      'postcss': '^8.4.0',
      'tailwindcss': '^3.4.0',
      'typescript': '^5.3.0'
    }
  };

  return {
    path: 'package.json',
    content: JSON.stringify(packageJson, null, 2)
  };
}

function generateEslintConfig() {
  return {
    path: 'eslint.config.mjs',
    content: renderTemplate('generateEslintConfig.tpl')
  };
}

function generateNextConfig(config) {
  return {
    path: 'next.config.js',
    content: renderTemplate('generateNextConfig.tpl')
  };
}

function generateTailwindConfig() {
  return {
    path: 'tailwind.config.js',
    content: renderTemplate('generateTailwindConfig.tpl')
  };
}

function generatePostCSSConfig() {
  return {
    path: 'postcss.config.js',
    content: renderTemplate('generatePostCSSConfig.tpl')
  };
}

function generateTSConfig() {
  return {
    path: 'tsconfig.json',
    content: JSON.stringify({
      compilerOptions: {
        target: 'es2017',
        lib: ['dom', 'dom.iterable', 'esnext'],
        allowJs: true,
        skipLibCheck: true,
        strict: true,
        noEmit: true,
        esModuleInterop: true,
        module: 'esnext',
        moduleResolution: 'bundler',
        resolveJsonModule: true,
        isolatedModules: true,
        jsx: 'preserve',
        incremental: true,
        plugins: [{ name: 'next' }],
        paths: {
          '@/*': ['./*']
        }
      },
      include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'],
      exclude: ['node_modules']
    }, null, 2)
  };
}

function generateNextEnvDts() {
  return {
    path: 'next-env.d.ts',
    content: '/// <reference types="next" />\n/// <reference types="next/image-types/global" />\n\n// NOTE: This file should not be edited\n'
  };
}

function generateGlobalCSS() {
  return {
    path: 'app/globals.css',
    content: renderTemplate('generateGlobalCSS.tpl')
  };
}

function generateLayout(projectName) {
  const title = formatProjectTitle(projectName);

  return {
    path: 'app/layout.tsx',
    content: renderTemplate('generateLayout.tpl', { title })
  };
}

function generateProviders() {
  return {
    path: 'app/providers.tsx',
    content: renderTemplate('generateProviders.tpl')
  };
}

function generateHomePage(projectName, entities) {
  const title = formatProjectTitle(projectName);

  const entityLinks = entities.map(e => {
    const name = e.name.toLowerCase();
    const plural = name.endsWith('s') ? name : name + 's';
    return `          <Link
            href="/${plural}"
            className="group rounded-lg border border-transparent px-5 py-4 transition-colors hover:border-gray-300 hover:bg-gray-100"
          >
            <h2 className="mb-3 text-2xl font-semibold">
              ${e.name}s{' '}
              <span className="inline-block transition-transform group-hover:translate-x-1 motion-reduce:transform-none">
                &rarr;
              </span>
            </h2>
            <p className="m-0 max-w-[30ch] text-sm opacity-50">
              Manage ${name} records
            </p>
          </Link>`;
  }).join('\n\n') || '        <p className="text-muted-foreground">No entities configured yet.</p>';

  return {
    path: 'app/page.tsx',
    content: renderTemplate('generateHomePage.tpl', { title, entityLinks })
  };
}

function generatePrismaStub() {
  return {
    path: 'lib/prisma.ts',
    content: `type PrismaRecord = Record<string, unknown>

interface PrismaDelegate {
  findMany: (args?: PrismaRecord) => Promise<PrismaRecord[]>
  findUnique: (args?: PrismaRecord) => Promise<PrismaRecord | null>
  create: (args?: { data?: PrismaRecord }) => Promise<PrismaRecord>
  update: (args?: { where?: PrismaRecord; data?: PrismaRecord }) => Promise<PrismaRecord>
  delete: (args?: { where?: PrismaRecord }) => Promise<PrismaRecord>
}

function makeDelegate(): PrismaDelegate {
  return {
    async findMany() {
      return []
    },
    async findUnique() {
      return null
    },
    async create(args = {}) {
      return { id: 'generated-id', ...(args.data || {}) }
    },
    async update(args = {}) {
      return { id: String(args.where?.id || 'generated-id'), ...(args.data || {}) }
    },
    async delete(args = {}) {
      return { id: String(args.where?.id || 'generated-id') }
    }
  }
}

export const prisma = new Proxy({}, { get: () => makeDelegate() }) as Record<string, PrismaDelegate>
`
  };
}

function generateUIComponents() {
  return [
    {
      path: 'components/ui/button.tsx',
      content: renderTemplate('generateUIComponents.tpl')
    },
    {
      path: 'components/ui/input.tsx',
      content: renderTemplate('generateUIComponents-2.tpl')
    },
    {
      path: 'components/ui/card.tsx',
      content: renderTemplate('generateUIComponents-3.tpl')
    },
    {
      path: 'components/ui/table.tsx',
      content: renderTemplate('generateUIComponents-4.tpl')
    }
  ];
}

function generateUtils() {
  return {
    path: 'lib/utils.ts',
    content: renderTemplate('generateUtils.tpl')
  };
}

function generateAPIClient() {
  return {
    path: 'lib/api.ts',
    content: renderTemplate('generateAPIClient.tpl')
  };
}

function generateEntityFiles(entity, config) {
  const files = [];
  const name = entity.name;
  const nameLower = name.toLowerCase();
  const plural = nameLower.endsWith('s') ? nameLower : nameLower + 's';
  const fields = entity.fields || [];
  const typeFields = fields.map((field) => `  ${field.name}: ${mapFieldTypeToTS(field.type)}`).join('\n');
  const tableHeaders = fields.slice(0, 4).map((field) => `                <TableHead>${field.name}</TableHead>`).join('\n');
  const tableCells = fields.slice(0, 4).map((field) => `                  <TableCell>{String(item.${field.name})}</TableCell>`).join('\n');
  const initialFormState = fields.map((field) => `    ${field.name}: ${getDefaultValue(field.type)},`).join('\n');
  const detailFormState = fields.map((field) => `        ${field.name}: data.data.${field.name},`).join('\n');
  const createFormFields = fields.map((field) => `            <div>
              <label className="text-sm font-medium">${field.name}</label>
              <Input
                type="${getInputType(field.type)}"
                value={formData.${field.name}}
                onChange={(e) => setFormData({ ...formData, ${field.name}: ${getInputParser(field.type)} })}
                ${field.required ? 'required' : ''}
              />
            </div>`).join('\n');
  const editFormFields = fields.map((field) => `            <div>
              <label className="text-sm font-medium">${field.name}</label>
              <Input
                type="${getInputType(field.type)}"
                value={formData.${field.name}}
                onChange={(e) => setFormData({ ...formData, ${field.name}: ${getInputParser(field.type)} })}
              />
            </div>`).join('\n');

  // List page
  files.push({
    path: `app/${plural}/page.tsx`,
    content: renderTemplate('generateEntityFiles.tpl', {
      name,
      plural,
      typeFields,
      tableHeaders,
      tableCells,
      emptyColSpan: fields.slice(0, 4).length + 2,
      detailHrefPrefix: `/${plural}`
    })
  });

  // New/Create page
  files.push({
    path: `app/${plural}/new/page.tsx`,
    content: renderTemplate('generateEntityFiles-2.tpl', {
      name,
      nameLower,
      plural,
      initialFormState,
      formFields: createFormFields
    })
  });

  // Detail/Edit page
  files.push({
    path: `app/${plural}/[id]/page.tsx`,
    content: renderTemplate('generateEntityFiles-3.tpl', {
      name,
      plural,
      typeFields,
      initialFormState,
      detailFormState,
      formFields: editFormFields
    })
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
    path: `app/api/${plural}/route.ts`,
    content: renderTemplate('generateEntityAPIRoutes.tpl', { nameLower, plural })
  });

  // Single item routes
  files.push({
    path: `app/api/${plural}/[id]/route.ts`,
    content: renderTemplate('POST.tpl', { name, nameLower })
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

function getInputParser(type) {
  const parsers = {
    'int': 'parseInt(e.target.value) || 0',
    'integer': 'parseInt(e.target.value) || 0',
    'float': 'parseFloat(e.target.value) || 0',
    'decimal': 'parseFloat(e.target.value) || 0',
    'boolean': 'e.target.checked',
    'bool': 'e.target.checked'
  };
  return parsers[type?.toLowerCase()] || 'e.target.value';
}

export default generate;
