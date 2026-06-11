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
 * React Framework Generator
 *
 * Generates React + Vite applications with TypeScript, TailwindCSS, and React Query.
 * Returns array of { path, content } for idempotent generation.
 */

/**
 * Generate React application files
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @returns {Array<{path: string, content: string}>}
 */
export async function generate(config, context) {
  const files = [];
  const { projectName, entities = [] } = context;

  // Core files
  files.push(generatePackageJson(config, projectName));
  files.push(generateViteConfig());
  files.push(generateTSConfig());
  files.push(generateTSConfigNode());
  files.push(generateEslintConfig());
  files.push(generateTailwindConfig());
  files.push(generatePostCSSConfig());
  files.push(generateIndexHtml(projectName));
  files.push(generateViteEnvDts());
  files.push(generateMainTsx());
  files.push(generateAppTsx(projectName, entities));
  files.push(generateGlobalCSS());
  files.push(generateEnvExample());

  // Utils
  files.push(generateCNUtil());
  files.push(generateAPIClient());

  // UI Components
  files.push(...generateUIComponents());

  // Layout
  files.push(generateLayout(projectName));

  // Generate entity pages, hooks, and API functions
  for (const entity of entities) {
    files.push(...generateEntityFiles(entity, config));
  }

  // Home page
  files.push(generateHomePage(projectName, entities));

  return files;
}

function generatePackageJson(config, projectName) {
  const packageJson = {
    name: projectName,
    private: true,
    version: '0.1.0',
    type: 'module',
    scripts: {
      dev: 'vite',
      build: 'tsc && vite build',
      lint: 'eslint .',
      preview: 'vite preview',
      typecheck: 'tsc --noEmit'
    },
    dependencies: {
      'react': '^18.2.0',
      'react-dom': '^18.2.0',
      'react-router-dom': '^6.22.0',
      '@tanstack/react-query': '^5.24.0',
      'axios': '^1.6.0',
      'clsx': '^2.1.0',
      'tailwind-merge': '^2.2.0'
    },
    devDependencies: {
      '@types/react': '^18.2.0',
      '@types/react-dom': '^18.2.0',
      '@types/node': '^24.5.2',
      '@eslint/js': '^9.39.1',
      '@typescript-eslint/eslint-plugin': '^8.46.1',
      '@typescript-eslint/parser': '^8.46.1',
      '@vitejs/plugin-react': '^5.0.0',
      'autoprefixer': '^10.4.0',
      'eslint': '^9.39.1',
      'eslint-plugin-react-hooks': '^5.2.0',
      'eslint-plugin-react-refresh': '^0.4.24',
      'globals': '^16.4.0',
      'postcss': '^8.4.0',
      'tailwindcss': '^3.4.0',
      'typescript': '^5.3.0',
      'vite': '^7.2.0'
    }
  };

  return {
    path: 'package.json',
    content: JSON.stringify(packageJson, null, 2)
  };
}

function generateViteConfig() {
  return {
    path: 'vite.config.ts',
    content: renderTemplate('generateViteConfig.tpl')
  };
}

function generateTSConfig() {
  return {
    path: 'tsconfig.json',
    content: JSON.stringify({
      compilerOptions: {
        target: 'ES2020',
        useDefineForClassFields: true,
        lib: ['ES2020', 'DOM', 'DOM.Iterable'],
        module: 'ESNext',
        skipLibCheck: true,
        moduleResolution: 'bundler',
        allowImportingTsExtensions: true,
        resolveJsonModule: true,
        isolatedModules: true,
        noEmit: true,
        jsx: 'react-jsx',
        strict: true,
        noUnusedLocals: true,
        noUnusedParameters: true,
        noFallthroughCasesInSwitch: true,
        baseUrl: '.',
        paths: {
          '@/*': ['./src/*']
        }
      },
      include: ['src'],
      references: [{ path: './tsconfig.node.json' }]
    }, null, 2)
  };
}

function generateTSConfigNode() {
  return {
    path: 'tsconfig.node.json',
    content: JSON.stringify({
      compilerOptions: {
        composite: true,
        skipLibCheck: true,
        module: 'ESNext',
        moduleResolution: 'bundler',
        allowSyntheticDefaultImports: true,
        types: ['node']
      },
      include: ['vite.config.ts']
    }, null, 2)
  };
}

function generateEslintConfig() {
  return {
    path: 'eslint.config.js',
    content: renderTemplate('generateEslintConfig.tpl')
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

function generateIndexHtml(projectName) {
  const title = formatProjectTitle(projectName);

  return {
    path: 'index.html',
    content: renderTemplate('generateIndexHtml.tpl', { title })
  };
}

function generateViteEnvDts() {
  return {
    path: 'src/vite-env.d.ts',
    content: '/// <reference types="vite/client" />\n'
  };
}

function generateMainTsx() {
  return {
    path: 'src/main.tsx',
    content: renderTemplate('generateMainTsx.tpl')
  };
}

function generateAppTsx(projectName, entities) {
  const imports = entities.map(e => {
    const Name = e.name.charAt(0).toUpperCase() + e.name.slice(1);
    const plural = e.name.toLowerCase().endsWith('s') ? e.name.toLowerCase() : e.name.toLowerCase() + 's';
    return `import ${Name}ListPage from '@/pages/${plural}/${Name}ListPage';
import ${Name}DetailPage from '@/pages/${plural}/${Name}DetailPage';
import ${Name}CreatePage from '@/pages/${plural}/${Name}CreatePage';`;
  }).join('\n');

  const routes = entities.map(e => {
    const Name = e.name.charAt(0).toUpperCase() + e.name.slice(1);
    const plural = e.name.toLowerCase().endsWith('s') ? e.name.toLowerCase() : e.name.toLowerCase() + 's';
    return `          <Route path="/${plural}" element={<${Name}ListPage />} />
          <Route path="/${plural}/new" element={<${Name}CreatePage />} />
          <Route path="/${plural}/:id" element={<${Name}DetailPage />} />`;
  }).join('\n');

  return {
    path: 'src/App.tsx',
    content: renderTemplate('generateAppTsx.tpl', { imports, routes })
  };
}

function generateGlobalCSS() {
  return {
    path: 'src/index.css',
    content: renderTemplate('generateGlobalCSS.tpl')
  };
}

function generateEnvExample() {
  return {
    path: '.env.example',
    content: `# API URL
# Optional absolute API base URL (must include /api when set)
# VITE_API_BASE_URL=https://api.your-domain.com/api

# Optional local proxy target for Vite dev server
VITE_PROXY_TARGET=http://localhost:3001

# Optional setup wizard URL override
# VITE_SETUP_WIZARD_URL=/setup

`
  };
}

function generateCNUtil() {
  return {
    path: 'src/lib/utils.ts',
    content: renderTemplate('generateCNUtil.tpl')
  };
}

function generateAPIClient() {
  return {
    path: 'src/lib/api.ts',
    content: renderTemplate('generateAPIClient.tpl')
  };
}

function generateUIComponents() {
  return [
    {
      path: 'src/components/ui/Button.tsx',
      content: renderTemplate('generateUIComponents.tpl')
    },
    {
      path: 'src/components/ui/Input.tsx',
      content: renderTemplate('generateUIComponents-2.tpl')
    },
    {
      path: 'src/components/ui/Card.tsx',
      content: renderTemplate('generateUIComponents-3.tpl')
    },
    {
      path: 'src/components/ui/Table.tsx',
      content: renderTemplate('CardFooter.tpl')
    },
    {
      path: 'src/components/ui/Spinner.tsx',
      content: renderTemplate('TableCell.tpl')
    }
  ];
}

function generateLayout(projectName) {
  const title = formatProjectTitle(projectName);

  return {
    path: 'src/components/Layout.tsx',
    content: renderTemplate('generateLayout.tpl', { title })
  };
}

function generateHomePage(projectName, entities) {
  const title = formatProjectTitle(projectName);

  const entityLinks = entities.map(e => {
    const name = e.name.toLowerCase();
    const plural = name.endsWith('s') ? name : name + 's';
    const displayName = e.name.charAt(0).toUpperCase() + e.name.slice(1);

    return `        <Link
          to="/${plural}"
          className="group rounded-lg border border-transparent px-5 py-4 transition-colors hover:border-gray-300 hover:bg-gray-100 dark:hover:border-gray-700 dark:hover:bg-gray-800"
        >
          <h2 className="mb-3 text-2xl font-semibold">
            ${displayName}s{' '}
            <span className="inline-block transition-transform group-hover:translate-x-1">
              &rarr;
            </span>
          </h2>
          <p className="m-0 max-w-[30ch] text-sm text-muted-foreground">
            Manage ${name} records
          </p>
        </Link>`;
  }).join('\n\n') || '        <p className="text-muted-foreground col-span-full">No entities configured yet.</p>';

  return {
    path: 'src/pages/HomePage.tsx',
    content: renderTemplate('generateHomePage.tpl', { title, entityLinks })
  };
}

function generateEntityFiles(entity, config) {
  const files = [];
  const name = entity.name.toLowerCase();
  const plural = name.endsWith('s') ? name : name + 's';
  const Name = entity.name.charAt(0).toUpperCase() + entity.name.slice(1);
  const fields = entity.fields || [];

  // Types
  files.push(generateEntityTypes(entity, Name, fields));

  // API functions
  files.push(generateEntityAPI(entity, Name, plural, name));

  // Hooks
  files.push(generateEntityHooks(entity, Name, plural, name));

  // Pages
  files.push(generateListPage(entity, Name, plural, name, fields));
  files.push(generateDetailPage(entity, Name, plural, name, fields));
  files.push(generateCreatePage(entity, Name, plural, name, fields));

  return files;
}

function generateEntityTypes(entity, Name, fields) {
  const typeFields = fields.map(f => {
    let tsType = 'string';
    if (f.type === 'number' || f.type === 'Int' || f.type === 'Float') {
      tsType = 'number';
    } else if (f.type === 'boolean' || f.type === 'Boolean') {
      tsType = 'boolean';
    } else if (f.type === 'Date' || f.type === 'DateTime') {
      tsType = 'string';
    }
    const optional = f.required === false ? '?' : '';
    return `  ${f.name}${optional}: ${tsType};`;
  }).join('\n');

  return {
    path: `src/types/${Name.toLowerCase()}.ts`,
    content: renderTemplate('generateEntityTypes.tpl', { Name, typeFields })
  };
}

function generateEntityAPI(entity, Name, plural, name) {
  return {
    path: `src/api/${name}.ts`,
    content: renderTemplate('generateEntityAPI.tpl', { Name, plural, name })
  };
}

function generateEntityHooks(entity, Name, plural, name) {
  return {
    path: `src/hooks/use${Name}.ts`,
    content: renderTemplate('generateEntityHooks.tpl', { Name, plural, name })
  };
}

function generateListPage(entity, Name, plural, name, fields) {
  const displayFields = fields.slice(0, 4);
  const tableHeaders = displayFields
    .map((field) => `              <TableHead>${field.name.charAt(0).toUpperCase() + field.name.slice(1)}</TableHead>`)
    .join('\n');
  const tableCells = displayFields
    .map((field) => `                  <TableCell>{String(item.${field.name} ?? '')}</TableCell>`)
    .join('\n');

  return {
    path: `src/pages/${plural}/${Name}ListPage.tsx`,
    content: renderTemplate('generateListPage.tpl', {
      Name,
      plural,
      name,
      tableHeaders,
      tableCells,
      emptyColSpan: displayFields.length + 1
    })
  };
}

function generateDetailPage(entity, Name, plural, name, fields) {
  const itemAssignments = fields.map((field) => `        ${field.name}: item.${field.name},`).join('\n');
  const fieldInputs = fields.map(f => {
    const label = f.name.charAt(0).toUpperCase() + f.name.slice(1);
    if (f.type === 'boolean' || f.type === 'Boolean') {
      return `          <div className="flex items-center gap-2">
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
    return `          <div>
            <label htmlFor="${f.name}" className="block text-sm font-medium mb-1">
              ${label}
            </label>
            <Input
              id="${f.name}"
              name="${f.name}"
              type="${inputType}"
              value={formData.${f.name} || ''}
              onChange={(e) => setFormData({ ...formData, ${f.name}: e.target.value })}
            />
          </div>`;
  }).join('\n\n');

  return {
    path: `src/pages/${plural}/${Name}DetailPage.tsx`,
    content: renderTemplate('generateDetailPage.tpl', { Name, plural, name, fieldInputs, itemAssignments })
  };
}

function generateCreatePage(entity, Name, plural, name, fields) {
  const fieldInputs = fields.map(f => {
    const label = f.name.charAt(0).toUpperCase() + f.name.slice(1);
    if (f.type === 'boolean' || f.type === 'Boolean') {
      return `          <div className="flex items-center gap-2">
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
    const required = f.required !== false ? 'required' : '';
    return `          <div>
            <label htmlFor="${f.name}" className="block text-sm font-medium mb-1">
              ${label}${f.required !== false ? ' *' : ''}
            </label>
            <Input
              id="${f.name}"
              name="${f.name}"
              type="${inputType}"
              value={formData.${f.name} || ''}
              onChange={(e) => setFormData({ ...formData, ${f.name}: e.target.value })}
              ${required}
            />
          </div>`;
  }).join('\n\n');

  return {
    path: `src/pages/${plural}/${Name}CreatePage.tsx`,
    content: renderTemplate('generateCreatePage.tpl', { Name, plural, name, fieldInputs })
  };
}

export default { generate };
