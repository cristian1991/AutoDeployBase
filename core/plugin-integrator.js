/**
 * Plugin Integrator
 *
 * Post-generation integration phase that combines plugin outputs
 * into cohesive project files.
 *
 * Responsibilities:
 * - Generate providers.tsx from plugin provider registrations
 * - Inject CSS variables from plugins into globals.css
 * - Merge Prisma schemas from all plugins
 * - Generate admin sidebar from menu registrations
 * - Generate layout with server data loading
 *
 * This module is called AFTER all plugin generators have run,
 * reading from the SDK config files they wrote.
 */

import fs from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

/**
 * Main integration function - orchestrates all integration steps
 *
 * @param {string} outputDir - Project output directory
 * @param {Object} config - Project configuration
 * @param {Array} resolvedPlugins - Array of resolved plugin objects
 * @returns {Array} Array of file objects to write
 */
export function integratePlugins(outputDir, config, resolvedPlugins) {
  const integrationFiles = [];

  // Generate providers file
  const providersFile = generateProvidersFile(outputDir, config.framework);
  if (providersFile) {
    integrationFiles.push(providersFile);
  }

  // Generate CSS variables
  const cssFile = injectCSSVariables(outputDir);
  if (cssFile) {
    integrationFiles.push(cssFile);
  }

  // Generate Prisma schema merge
  const prismaFile = mergePrismaSchemas(outputDir, resolvedPlugins);
  if (prismaFile) {
    integrationFiles.push(prismaFile);
  }

  // Generate admin sidebar
  const sidebarFile = generateAdminSidebar(outputDir, resolvedPlugins);
  if (sidebarFile) {
    integrationFiles.push(sidebarFile);
  }

  // Generate layout integration (server data loading)
  const layoutFile = generateLayoutIntegration(outputDir, config.framework);
  if (layoutFile) {
    integrationFiles.push(layoutFile);
  }

  return integrationFiles;
}

/**
 * Generate providers.tsx file from plugin SDK configs
 * Reads the providers.json files written by SDK and generates app/providers.tsx
 *
 * @param {string} outputDir - Project output directory
 * @param {string} framework - Target framework (next, nuxt, sveltekit, etc.)
 * @returns {Object|null} File object with path and content, or null if no providers
 */
export function generateProvidersFile(outputDir, framework) {
  const configDir = path.join(outputDir, 'plugins', '.config');
  const providersFile = path.join(configDir, 'providers.json');

  if (!fs.existsSync(providersFile)) {
    return null; // No providers registered
  }

  const providersConfig = JSON.parse(fs.readFileSync(providersFile, 'utf-8'));

  if (!providersConfig.providers || providersConfig.providers.length === 0) {
    return null;
  }

  // Sort providers by order (higher order = outer wrapper)
  const sortedProviders = [...providersConfig.providers].sort(
    (a, b) => (b.order || 0) - (a.order || 0)
  );

  // Generate providers file based on framework
  let providersContent;

  switch (framework) {
  case 'next':
  case 'react':
  case 'remix':
    providersContent = generateReactProviders(sortedProviders);
    break;
  case 'nuxt':
    providersContent = generateNuxtPlugins(sortedProviders);
    break;
  case 'sveltekit':
    providersContent = generateSvelteProviders(sortedProviders);
    break;
  default:
    providersContent = generateReactProviders(sortedProviders);
  }

  return {
    path: 'app/providers.tsx',
    content: providersContent
  };
}

/**
 * Generate React providers file (Next.js, React, Remix)
 */
function generateReactProviders(providers) {
  const imports = new Set();
  const providerWraps = [];

  for (const p of providers) {
    imports.add(`import { ${p.name} } from '${p.import}';`);

    if (p.props && Object.keys(p.props).length > 0) {
      const propsStr = JSON.stringify(p.props);
      providerWraps.push(`    <${p.name} {...${propsStr}}>`);
    } else {
      providerWraps.push(`    <${p.name}>`);
    }
  }

  const importsStr = Array.from(imports).join('\n');
  const nesting = providerWraps.join('\n');

  // FIX: Create a copy before reversing to avoid mutating the original array
  const closingTags = [...providerWraps].reverse().map(line => {
    const name = line.match(/<(\w+)/)[1];
    return `    </${name}>`;
  }).join('\n');

  return `'use client';

${importsStr}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
${nesting}
      {children}
${closingTags}
  );
}
`;
}

/**
 * Generate Nuxt plugin file
 */
function generateNuxtPlugins(providers) {
  const imports = [];
  const installs = [];

  for (const p of providers) {
    if (p.import.startsWith('@/') || p.import.startsWith('~/')) {
      imports.push(`import ${p.name} from '${p.import}';`);
      installs.push(`  nuxtApp.vueApp.use(${p.name}, ${JSON.stringify(p.props || {})});`);
    }
  }

  return `${imports.join('\n')}

export default defineNuxtPlugin((nuxtApp) => {
${installs.join('\n')}
});
`;
}

/**
 * Generate Svelte context providers file
 */
function generateSvelteProviders(providers) {
  const imports = [];
  const contexts = [];

  for (const p of providers) {
    imports.push(`import { ${p.name}Context } from '${p.import}';`);
    contexts.push(`  ${p.name}Context.set(${JSON.stringify(p.props || {})});`);
  }

  return `import { setContext } from 'svelte';
${imports.join('\n')}

export function setupProviders() {
${contexts.join('\n')}
}
`;
}

/**
 * Inject CSS variables from plugins into globals.css
 * Reads css.json and injects plugin CSS variables into the existing globals.css
 *
 * @param {string} outputDir - Project output directory
 * @returns {Object|null} File object with path and content, or null if no CSS vars
 */
export function injectCSSVariables(outputDir) {
  const configDir = path.join(outputDir, 'plugins', '.config');
  const cssConfigFile = path.join(configDir, 'css.json');

  if (!fs.existsSync(cssConfigFile)) {
    return null;
  }

  const cssConfig = JSON.parse(fs.readFileSync(cssConfigFile, 'utf-8'));

  if (!cssConfig.plugins || Object.keys(cssConfig.plugins).length === 0) {
    return null;
  }

  // Generate CSS variables block
  const variableLines = [];

  for (const [pluginName, pluginCss] of Object.entries(cssConfig.plugins)) {
    if (pluginCss.variables && Object.keys(pluginCss.variables).length > 0) {
      variableLines.push(`  /* ${pluginName} plugin */`);
      for (const [key, value] of Object.entries(pluginCss.variables)) {
        // Keep the variable name as-is if it already starts with --
        // Otherwise add the -- prefix
        const cssVar = key.startsWith('--') ? key : `--${key}`;
        variableLines.push(`  ${cssVar}: ${value};`);
      }
    }
  }

  if (variableLines.length === 0) {
    return null;
  }

  const pluginVarsBlock = readTemplate('extracted', 'pluginVarsBlock.tpl').replaceAll("${variableLines.join('\\n')}", String(variableLines.join('\n')));

  // Read existing globals.css if it exists
  const globalsPath = path.join(outputDir, 'app', 'globals.css');
  let existingContent = '';

  if (fs.existsSync(globalsPath)) {
    existingContent = fs.readFileSync(globalsPath, 'utf-8');
  }

  // Check if we already have plugin variables block - replace it
  const pluginBlockRegex = /\n?\s*\/\* ===== Plugin CSS Variables \(Auto-generated\) =====.*?\/\* ===== End Plugin CSS Variables ===== \*\//s;

  if (pluginBlockRegex.test(existingContent)) {
    // Replace existing plugin block
    return {
      path: 'app/globals.css',
      content: existingContent.replace(pluginBlockRegex, pluginVarsBlock)
    };
  }

  // No existing plugin block - try to inject into :root
  const rootBlockRegex = /(:root\s*\{)([\s\S]*?)(\})/;
  const rootMatch = existingContent.match(rootBlockRegex);

  if (rootMatch) {
    // Found :root block - inject variables before closing brace
    const beforeRoot = existingContent.slice(0, rootMatch.index + rootMatch[1].length);
    const rootContent = rootMatch[2];
    const afterRoot = existingContent.slice(rootMatch.index + rootMatch[0].length);

    return {
      path: 'app/globals.css',
      content: beforeRoot + rootContent + pluginVarsBlock + '\n' + rootMatch[3] + afterRoot
    };
  }

  // No :root block - append new one with plugin variables
  const newContent = existingContent + `

/* Plugin CSS Variables - Auto-generated by AutoDeployBase */
:root {
${pluginVarsBlock}
}
`;

  return {
    path: 'app/globals.css',
    content: newContent
  };
}

/**
 * Merge Prisma schemas from all plugins
 * Appends plugin models directly to main prisma/schema.prisma with clear markers
 *
 * @param {string} outputDir - Project output directory
 * @param {Array} resolvedPlugins - Array of resolved plugin objects
 * @returns {Object|null} File object with path and content, or null if no schemas
 */
export function mergePrismaSchemas(outputDir, resolvedPlugins) {
  // Markers for plugin section
  const START_MARKER = '// ========== PLUGIN MODELS START ==========';
  const END_MARKER = '// ========== PLUGIN MODELS END ==========';

  // Generate plugin models section
  const pluginModels = generatePluginModelsSection(resolvedPlugins, outputDir);

  if (!pluginModels) {
    return null; // No plugin models to add
  }

  // Read existing schema
  const schemaPath = path.join(outputDir, 'prisma', 'schema.prisma');
  let existingSchema = '';

  if (fs.existsSync(schemaPath)) {
    existingSchema = fs.readFileSync(schemaPath, 'utf-8');
  }

  // Build the plugin section with markers
  const pluginSection = readTemplate('extracted', 'pluginSection.tpl').replaceAll('${START_MARKER}', String(START_MARKER)).replaceAll('${pluginModels}', String(pluginModels)).replaceAll('${END_MARKER}', String(END_MARKER));

  // Check if existing plugin section exists
  const startIdx = existingSchema.indexOf(START_MARKER);
  const endIdx = existingSchema.indexOf(END_MARKER);

  let newSchema;
  if (startIdx >= 0 && endIdx >= 0) {
    // Replace existing section
    newSchema = existingSchema.slice(0, startIdx).trimEnd() + 
                '\n\n' + pluginSection +
                existingSchema.slice(endIdx + END_MARKER.length);
  } else {
    // Append new section
    newSchema = existingSchema.trimEnd() + '\n\n' + pluginSection + '\n';
  }

  return {
    path: 'prisma/schema.prisma',
    content: newSchema
  };
}

/**
 * Generate the plugin models section content
 * Extracts model and enum definitions from all plugin schemas
 * Checks: 1) Central config, 2) Plugin source paths, 3) Generated output paths
 */
function generatePluginModelsSection(resolvedPlugins, outputDir) {
  const schemaLines = [];
  let hasModels = false;
  const processedPlugins = new Set();

  // First, check central config file for registered schemas
  const configPath = path.join(outputDir, 'plugins', '.config', 'prisma-schemas.json');
  if (fs.existsSync(configPath)) {
    try {
      const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      for (const [pluginName, schemaInfo] of Object.entries(config.schemas || {})) {
        if (fs.existsSync(schemaInfo.fullPath)) {
          const schemaContent = fs.readFileSync(schemaInfo.fullPath, 'utf-8');
          const extractedContent = extractModelsAndEnums(schemaContent);
          if (extractedContent) {
            schemaLines.push(`// ----- ${pluginName} -----`);
            schemaLines.push(extractedContent);
            schemaLines.push('');
            hasModels = true;
            processedPlugins.add(pluginName);
          }
        }
      }
    } catch (e) {
      console.warn('Failed to read prisma-schemas.json:', e.message);
    }
  }

  // Then check each resolved plugin's source directory
  for (const plugin of resolvedPlugins) {
    if (!plugin.path) continue;
    if (processedPlugins.has(plugin.name)) continue; // Already processed from config

    // Check multiple possible schema locations (source plugin paths)
    const possiblePaths = [
      path.join(plugin.path, 'prisma', 'schema.prisma'),
      path.join(plugin.path, 'templates', 'prisma', 'schema.prisma'),
      path.join(plugin.path, 'shared', 'prisma', 'schema.prisma')
    ];

    // Also check generated output directory
    if (outputDir) {
      possiblePaths.push(
        path.join(outputDir, 'plugins', plugin.name, 'prisma', 'schema.prisma')
      );
    }

    let schemaPath = null;
    for (const p of possiblePaths) {
      if (fs.existsSync(p)) {
        schemaPath = p;
        break;
      }
    }

    if (!schemaPath) {
      continue;
    }

    const schemaContent = fs.readFileSync(schemaPath, 'utf-8');

    // Extract only model and enum definitions (skip generator, datasource, comments)
    const extractedContent = extractModelsAndEnums(schemaContent);

    if (extractedContent) {
      schemaLines.push(`// ----- ${plugin.displayName || plugin.name} -----`);
      schemaLines.push(extractedContent);
      schemaLines.push('');
      hasModels = true;
    }
  }

  if (!hasModels) {
    return null;
  }

  return schemaLines.join('\n');
}

/**
 * Extract model and enum definitions from Prisma schema content
 * Filters out generator, datasource blocks and standalone comments
 */
function extractModelsAndEnums(schemaContent) {
  const lines = schemaContent.split('\n');
  const result = [];
  let inBlock = false;
  let blockType = null;
  let braceCount = 0;

  for (const line of lines) {
    const trimmed = line.trim();

    // Skip empty lines at the start
    if (result.length === 0 && trimmed === '') continue;

    // Detect start of blocks
    if (!inBlock) {
      if (trimmed.startsWith('generator ') || trimmed.startsWith('datasource ')) {
        // Skip generator and datasource blocks
        blockType = 'skip';
        inBlock = true;
        braceCount = (line.match(/{/g) || []).length - (line.match(/}/g) || []).length;
        continue;
      } else if (trimmed.startsWith('model ') || trimmed.startsWith('enum ')) {
        // Keep model and enum blocks
        blockType = 'keep';
        inBlock = true;
        braceCount = (line.match(/{/g) || []).length - (line.match(/}/g) || []).length;
        result.push(line);
        if (braceCount === 0) inBlock = false;
        continue;
      } else if (trimmed.startsWith('//')) {
        // Skip standalone comments (not inside model/enum)
        continue;
      } else if (trimmed === '') {
        // Skip empty lines between blocks
        continue;
      }
    }

    // Inside a block
    if (inBlock) {
      braceCount += (line.match(/{/g) || []).length - (line.match(/}/g) || []).length;

      if (blockType === 'keep') {
        result.push(line);
      }

      if (braceCount <= 0) {
        inBlock = false;
        blockType = null;
      }
    }
  }

  const content = result.join('\n').trim();
  return content.length > 0 ? content : null;
}

/**
 * Generate layout integration with server data loading
 * Reads plugin requirements and adds server-side data fetching to layout
 *
 * @param {string} outputDir - Project output directory
 * @param {string} framework - Target framework
 * @returns {Object|null} File object with path and content, or null if no integration needed
 */
export function generateLayoutIntegration(outputDir, framework) {
  const configDir = path.join(outputDir, 'plugins', '.config');
  const layoutConfigFile = path.join(configDir, 'layout-integration.json');

  if (!fs.existsSync(layoutConfigFile)) {
    return null;
  }

  const layoutConfig = JSON.parse(fs.readFileSync(layoutConfigFile, 'utf-8'));

  if (!layoutConfig.serverDataLoads || layoutConfig.serverDataLoads.length === 0) {
    return null;
  }

  // Generate server data loading code based on framework
  const serverDataImports = [];
  const serverDataFetches = [];
  const providerProps = [];

  for (const dataLoad of layoutConfig.serverDataLoads) {
    const { pluginName, dataFunction, propName } = dataLoad;

    serverDataImports.push(
      `import { ${dataFunction} } from '@/plugins/${pluginName}/lib/${dataFunction}';`
    );
    serverDataFetches.push(`  const ${propName} = await ${dataFunction}();`);
    providerProps.push(`${propName}={${propName}}`);
  }

  const importsStr = serverDataImports.join('\n');
  const fetchesStr = serverDataFetches.join('\n');
  const propsStr = providerProps.join(' ');

  let layoutContent;

  switch (framework) {
  case 'next':
  case 'remix':
    layoutContent = generateNextLayout(importsStr, fetchesStr, propsStr);
    break;
  case 'nuxt':
    layoutContent = generateNuxtLayout(importsStr, fetchesStr, propsStr);
    break;
  case 'sveltekit':
    layoutContent = generateSvelteLayout(importsStr, fetchesStr, propsStr);
    break;
  default:
    layoutContent = generateNextLayout(importsStr, fetchesStr, propsStr);
  }

  return {
    path: getLayoutPath(framework),
    content: layoutContent
  };
}

/**
 * Get the correct layout file path for each framework
 */
function getLayoutPath(framework) {
  switch (framework) {
  case 'next':
    return 'app/layout.tsx';
  case 'remix':
    return 'app/root.tsx';
  case 'nuxt':
    return 'layouts/default.vue';
  case 'sveltekit':
    return 'src/routes/+layout.svelte';
  default:
    return 'app/layout.tsx';
  }
}

/**
 * Generate Next.js layout with server data loading
 */
function generateNextLayout(imports, fetches, providerProps) {
  const propsAttr = providerProps ? ` ${providerProps}` : '';

  return `import type { Metadata } from 'next';
import { Providers } from './providers';
${imports}

export const metadata: Metadata = {
  title: 'AutoDeployBase App',
  description: 'Generated with AutoDeployBase',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
${fetches}

  return (
    <html lang="en">
      <body>
        <Providers${propsAttr}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
`;
}

/**
 * Generate Nuxt layout with server data loading
 * 
 * @param {string} imports - Import statements for data functions
 * @param {string} fetches - Fetch calls like "const propName = await dataFunction();"
 * @param {string} providerProps - Props string (not used in Nuxt, uses provide/inject instead)
 */
function generateNuxtLayout(imports, fetches, _providerProps) {
  // Extract prop names from fetches (e.g., "const settings = await getSettings();" -> "settings")
  const propNames = fetches.match(/const (\w+) =/g)?.map(m => m.replace('const ', '').replace(' =', '')) || [];
  const returnObject = propNames.map(name => `    ${name}`).join(',\n');
  const provides = propNames.map(name => `provide('${name}', data.value?.${name});`).join('\n');

  return `<script setup lang="ts">
${imports}

// Server-side data loading
const { data } = await useAsyncData('layout-data', async () => {
${fetches}
  return {
${returnObject}
  };
});

// Provide data to child components via Vue's provide/inject
${provides}
</script>

<template>
  <div>
    <slot />
  </div>
</template>
`;
}

/**
 * Generate SvelteKit layout with server data loading
 * 
 * Note: In SvelteKit, server-side data loading should be in +layout.server.ts
 * This generates both the layout component and indicates the server file is needed.
 * 
 * @param {string} imports - Import statements for data functions
 * @param {string} fetches - Fetch calls like "const propName = await dataFunction();"
 * @param {string} providerProps - Props string (used to set context in Svelte)
 */
function generateSvelteLayout(imports, fetches, _providerProps) {
  // Extract prop names from fetches (e.g., "const settings = await getSettings();" -> "settings")
  const propNames = fetches.match(/const (\w+) =/g)?.map(m => m.replace('const ', '').replace(' =', '')) || [];
  const returnObject = propNames.map(name => `    ${name}`).join(',\n');
  const contextSets = propNames.map(name => `  setContext('${name}', data.${name});`).join('\n');

  // Note: SvelteKit uses +layout.server.ts for server-side data loading
  // The fetches should actually go in +layout.server.ts, but for now we inline
  // TODO: Generate separate +layout.server.ts file
  return `<script lang="ts">
  import { setContext } from 'svelte';
${imports}

  export let data;

  // Provide data to child components via Svelte context
${contextSets}
</script>

<!-- 
  NOTE: Server-side data loading should be in +layout.server.ts:
  
  ${imports.replace(/\n/g, '\n  ')}
  
  export async function load() {
  ${fetches.replace(/\n/g, '\n  ')}
    return {
  ${returnObject.replace(/\n/g, '\n  ')}
    };
  }
-->

<slot />
`;
}

/**
 * Generate admin sidebar with registered menus
 * Reads admin menu registrations and generates sidebar component
 *
 * @param {string} outputDir - Project output directory
 * @param {Array} resolvedPlugins - Array of resolved plugin objects
 * @returns {Object|null} File object with path and content, or null if no menus
 */
export function generateAdminSidebar(outputDir, resolvedPlugins) {
  // First check the central config location
  const configDir = path.join(outputDir, 'plugins', '.config');
  const centralMenuFile = path.join(configDir, 'admin-menus.json');

  let menuConfig = [];

  // Load from central config if exists
  if (fs.existsSync(centralMenuFile)) {
    try {
      const config = JSON.parse(fs.readFileSync(centralMenuFile, 'utf-8'));
      menuConfig = config.menus || [];
    } catch (error) {
      console.warn('Failed to load central admin menus config:', error.message);
    }
  }

  // Also check each plugin's config directory
  for (const plugin of resolvedPlugins) {
    if (!plugin.path) continue;

    const pluginMenuFile = path.join(plugin.path, '.config', 'admin-menus.json');

    if (!fs.existsSync(pluginMenuFile)) {
      continue;
    }

    try {
      const pluginConfig = JSON.parse(fs.readFileSync(pluginMenuFile, 'utf-8'));
      const pluginMenus = pluginConfig.menus || pluginConfig;
      if (Array.isArray(pluginMenus)) {
        menuConfig.push(...pluginMenus);
      }
    } catch (error) {
      console.warn(`Failed to load admin menus for ${plugin.name}:`, error.message);
    }
  }

  if (menuConfig.length === 0) {
    return null;
  }

  // Sort by order (lower = higher in sidebar)
  menuConfig.sort((a, b) => (a.order || 999) - (b.order || 999));

  // Collect all unique icons used
  const usedIcons = new Set(['Settings']); // Always include Settings
  menuConfig.forEach(menu => {
    if (menu.icon) usedIcons.add(menu.icon);
  });

  // Generate sidebar component
  const menuItems = menuConfig.map(menu => {
    const icon = menu.icon || 'LayoutDashboard';
    usedIcons.add(icon);

    const childrenJsx = menu.children && menu.children.length > 0
      ? `
          <div className="menu-children">
            ${menu.children.map(child => `
            <Link href="${child.href}" className="menu-child-item">
              ${child.label}
            </Link>`).join('')}
          </div>`
      : '';

    return `
        <div key="${menu.id}" className="menu-group">
          <Link href="${menu.href}" className="menu-item">
            <${icon} className="menu-icon" size={18} />
            <span>${menu.label}</span>
          </Link>${childrenJsx}
        </div>`;
  }).join('\n');

  const iconImports = Array.from(usedIcons).join(', ');

  return {
    path: 'components/admin/AdminSidebar.tsx',
    content: `'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ${iconImports} } from 'lucide-react';

export function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="admin-sidebar">
      <div className="sidebar-header">
        <h2>Admin Panel</h2>
      </div>

      <nav className="sidebar-nav">
${menuItems}
      </nav>

      <div className="sidebar-footer">
        <Link href="/admin/settings" className="menu-item">
          <Settings className="menu-icon" size={18} />
          <span>Settings</span>
        </Link>
      </div>
    </aside>
  );
}

export default AdminSidebar;
`
  };
}

// Export all functions
export default {
  integratePlugins,
  generateProvidersFile,
  injectCSSVariables,
  mergePrismaSchemas,
  generateLayoutIntegration,
  generateAdminSidebar
};
