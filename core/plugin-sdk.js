/**
 * Plugin SDK
 *
 * Safe, predictable utilities for plugin generators.
 * All operations are file-based and easy to validate.
 *
 * DESIGN PRINCIPLES:
 * 1. File-based templates - Real TypeScript/React files, not strings
 * 2. Isolated folders - Plugin files go to `plugins/[plugin-name]/` to avoid conflicts
 * 3. Explicit operations - All file modifications are tracked and reversible
 * 4. No runtime code - SDK runs at generation time only
 * 5. Predictable output - Same input = same output (idempotent)
 *
 * FOLDER STRUCTURE:
 * Generated projects use isolated plugin folders:
 *
 *   project/
 *   ├── plugins/                      # All plugin code lives here
 *   │   ├── theme-editor/             # Each plugin has its own folder
 *   │   │   ├── lib/
 *   │   │   │   ├── theme-manager.ts
 *   │   │   │   └── theme-server.ts
 *   │   │   ├── components/
 *   │   │   │   └── theme/
 *   │   │   │       ├── ThemeProvider.tsx
 *   │   │   │       └── ...
 *   │   │   ├── api/                  # API routes
 *   │   │   │   └── user/settings/route.ts
 *   │   │   └── prisma/               # Schema additions
 *   │   │       └── schema.prisma
 *   │   └── cms-editor/               # Another plugin
 *   │       └── ...
 *   ├── lib/                          # Core project libs
 *   ├── components/                   # Core project components
 *   └── app/                          # Next.js app directory
 *       ├── api/
 *       │   └── plugins/              # Plugin API routes are mounted here
 *       │       ├── theme-editor/     # Symlink/re-export to plugins/theme-editor/api
 *       │       └── cms-editor/
 *       └── ...
 */

import fs from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

import crypto from 'crypto';
import {
  detectFramework as detectFw,
  getPatterns,
  getMitosisTarget,
  getSupportedFrameworks,
  generateProviderWrapper
} from './framework-patterns/index.js';

/**
 * SDK Error class for better error handling
 */
export class PluginSDKError extends Error {
  constructor(message, code, details = {}) {
    super(message);
    this.name = 'PluginSDKError';
    this.code = code;
    this.details = details;
  }
}

function normalizePluginRoute(route) {
  if (typeof route !== 'string') {
    throw new PluginSDKError('API route must be a string', 'INVALID_PLUGIN_ROUTE');
  }

  const normalized = route.trim().replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized) {
    throw new PluginSDKError('API route cannot be empty', 'INVALID_PLUGIN_ROUTE');
  }

  const cleaned = path.posix.normalize(normalized);
  if (cleaned.startsWith('../') || cleaned === '..' || cleaned.includes('/../')) {
    throw new PluginSDKError(`API route cannot escape plugin namespace: ${route}`, 'INVALID_PLUGIN_ROUTE');
  }

  if (
    cleaned.startsWith('api/')
    || cleaned.startsWith('app/api/')
    || cleaned.startsWith('plugins/')
    || cleaned.includes('route.ts')
    || cleaned.includes('route.js')
  ) {
    throw new PluginSDKError(`API route must be plugin-relative and omit framework/base prefixes: ${route}`, 'INVALID_PLUGIN_ROUTE');
  }

  return cleaned;
}

function normalizeSchemaRegistrationPath(schemaFile) {
  if (typeof schemaFile !== 'string') {
    throw new PluginSDKError('schemaFile must be a string', 'INVALID_SCHEMA_FILE');
  }

  const normalized = schemaFile.trim().replace(/\\/g, '/');
  if (!normalized) {
    throw new PluginSDKError('schemaFile cannot be empty', 'INVALID_SCHEMA_FILE');
  }

  const cleaned = path.posix.normalize(normalized).replace(/^\.\//, '');
  if (cleaned.startsWith('../') || cleaned === '..' || cleaned.includes('/../')) {
    throw new PluginSDKError(`schemaFile cannot escape plugin namespace: ${schemaFile}`, 'INVALID_SCHEMA_FILE');
  }

  if (cleaned.startsWith('/') || cleaned.startsWith('plugins/')) {
    throw new PluginSDKError(`schemaFile must stay inside the plugin folder: ${schemaFile}`, 'INVALID_SCHEMA_FILE');
  }

  if (!cleaned.endsWith('.prisma')) {
    throw new PluginSDKError(`schemaFile must reference a .prisma file: ${schemaFile}`, 'INVALID_SCHEMA_FILE');
  }

  return cleaned;
}

function validateCommunitySchemaNamespace(schemaPath, pluginName, result) {
  if (!fs.existsSync(schemaPath)) {
    return;
  }

  const manifestPath = path.join(path.dirname(schemaPath), '..', 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    return;
  }

  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch {
    return;
  }

  if (manifest?.tier !== 'community') {
    return;
  }

  const schema = fs.readFileSync(schemaPath, 'utf8');
  const namespacePrefix = String(pluginName || '')
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
  const modelBlocks = [...schema.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)];

  for (const match of modelBlocks) {
    const modelName = match[1];
    const body = match[2] || '';
    const mapMatch = body.match(/@@map\("([^"]+)"\)/);
    const mappedTable = mapMatch?.[1] || '';
    const tablePrefix = pluginName.replace(/[^a-zA-Z0-9]+/g, '_').toLowerCase();
    const isNamespacedModel = namespacePrefix && modelName.startsWith(namespacePrefix);
    const isNamespacedTable = mappedTable.startsWith(`${tablePrefix}_`);

    if (!isNamespacedModel && !isNamespacedTable) {
      throw new PluginSDKError(
        `Community schema model ${modelName} must be namespaced with ${namespacePrefix}* or @@map("${tablePrefix}_...")`,
        'INVALID_SCHEMA_NAMESPACE',
        { modelName, pluginName }
      );
    }
  }
}

/**
 * Result object for SDK operations
 * @typedef {Object} SDKResult
 * @property {boolean} success - Whether the operation succeeded
 * @property {string[]} files - List of files created/modified
 * @property {string[]} warnings - Non-fatal warnings
 * @property {Error[]} errors - Any errors encountered
 */

/**
 * Copy all template files from plugin to project
 *
 * Templates are copied to an isolated folder: `plugins/[plugin-name]/`
 * This prevents file name conflicts between plugins.
 *
 * @param {Object} options - Copy options
 * @param {string} options.pluginDir - Plugin root directory (where manifest.json is)
 * @param {string} options.pluginName - Plugin name (e.g., 'theme-editor')
 * @param {string} options.projectDir - Target project directory
 * @param {string} [options.templatesDir='templates'] - Templates folder name within plugin
 * @returns {SDKResult} Result with list of copied files
 *
 * @example
 * await copyTemplates({
 *   pluginDir: __dirname,
 *   pluginName: 'theme-editor',
 *   projectDir: '/path/to/project',
 * });
 * // Copies templates/ to project/plugins/theme-editor/
 */
export async function copyTemplates(options) {
  const { pluginDir, pluginName, projectDir, templatesDir = 'templates', skipEntries } = options;

  const result = {
    success: false,
    files: [],
    warnings: [],
    errors: []
  };

  try {
    const sourceDir = path.join(pluginDir, templatesDir);
    const targetDir = path.join(projectDir, 'plugins', pluginName);

    // Check source exists
    if (!fs.existsSync(sourceDir)) {
      throw new PluginSDKError(
        `Templates directory not found: ${sourceDir}`,
        'TEMPLATES_NOT_FOUND'
      );
    }

    // Recursively copy all files
    const copiedFiles = await copyDirectoryRecursive(sourceDir, targetDir, { skipEntries });
    result.files = copiedFiles;
    result.success = true;
  } catch (error) {
    result.errors.push(error);
  }

  return result;
}

/**
 * Recursively copy a directory
 * @param {string} source - Source directory
 * @param {string} target - Target directory
 * @returns {Promise<string[]>} List of copied file paths (relative to target)
 */
async function copyDirectoryRecursive(source, target, options = {}) {
  const { skipEntries } = options;
  const files = [];

  // Create target directory if needed
  if (!fs.existsSync(target)) {
    fs.mkdirSync(target, { recursive: true });
  }

  const items = fs.readdirSync(source, { withFileTypes: true });

  for (const item of items) {
    if (skipEntries?.has(item.name)) {
      continue;
    }

    const sourcePath = path.join(source, item.name);
    const targetPath = path.join(target, item.name);

    if (item.isDirectory()) {
      const subFiles = await copyDirectoryRecursive(sourcePath, targetPath, options);
      files.push(...subFiles);
    } else {
      // Copy file
      const content = fs.readFileSync(sourcePath);
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.writeFileSync(targetPath, content);
      files.push(targetPath);
    }
  }

  return files;
}

/**
 * Register API routes from plugin to the app's API directory
 *
 * Creates re-export files in app/api/plugins/[plugin-name]/ that import
 * from the plugin's isolated folder.
 *
 * @param {Object} options - Registration options
 * @param {string} options.pluginName - Plugin name
 * @param {string} options.projectDir - Target project directory
 * @param {string[]} options.routes - List of API routes (e.g., ['user/settings', 'cms/contents'])
 * @returns {SDKResult} Result with list of created route files
 *
 * @example
 * await registerAPIRoutes({
 *   pluginName: 'theme-editor',
 *   projectDir: '/path/to/project',
 *   routes: ['user/settings']
 * });
 * // Creates app/api/plugins/theme-editor/user/settings/route.ts
 */
export async function registerAPIRoutes(options) {
  const { pluginName, projectDir, routes } = options;

  const result = {
    success: false,
    files: [],
    warnings: [],
    errors: []
  };

  try {
    for (const route of routes) {
      const normalizedRoute = normalizePluginRoute(route);
      const routeDir = path.join(projectDir, 'app', 'api', 'plugins', pluginName, normalizedRoute);
      const routeFile = path.join(routeDir, 'route.ts');

      const pluginAppApiRoutePath = path.join(projectDir, 'plugins', pluginName, 'app', 'api', normalizedRoute, 'route.ts');
      const usesAppApiLayout = fs.existsSync(pluginAppApiRoutePath);
      const routeExportPath = usesAppApiLayout
        ? `@/plugins/${pluginName}/app/api/${normalizedRoute}/route`
        : `@/plugins/${pluginName}/api/${normalizedRoute}/route`;

      const content = readTemplate('extracted', 'content.tpl').replaceAll('${routeExportPath}', String(routeExportPath));

      fs.mkdirSync(routeDir, { recursive: true });
      fs.writeFileSync(routeFile, content);
      result.files.push(routeFile);
    }

    result.success = true;
  } catch (error) {
    result.errors.push(error);
  }

  return result;
}

/**
 * Generate plugin barrel exports for easy importing
 *
 * Creates index files that re-export components and utilities from
 * the plugin's isolated folder, making imports cleaner:
 *
 *   import { ThemeEditor } from '@/plugins/theme-editor';
 *
 * @param {Object} options - Export options
 * @param {string} options.pluginName - Plugin name
 * @param {string} options.projectDir - Target project directory
 * @param {Object} options.exports - Export configuration
 * @param {string[]} [options.exports.components] - Component paths to export
 * @param {string[]} [options.exports.hooks] - Hook paths to export
 * @param {string[]} [options.exports.lib] - Utility paths to export
 * @returns {SDKResult} Result
 */
export async function generateExports(options) {
  const { pluginName, projectDir, exports: exportConfig } = options;

  const result = {
    success: false,
    files: [],
    warnings: [],
    errors: []
  };

  try {
    const pluginDir = path.join(projectDir, 'plugins', pluginName);
    const indexPath = path.join(pluginDir, 'index.ts');

    const lines = [
      `// Auto-generated barrel exports for ${pluginName} plugin`,
      '// Import from this file: import { ... } from "@/plugins/' + pluginName + '"',
      ''
    ];

    // Add component exports
    if (exportConfig.components) {
      for (const comp of exportConfig.components) {
        lines.push(`export * from './components/${comp}';`);
      }
    }

    // Add hook exports
    if (exportConfig.hooks) {
      for (const hook of exportConfig.hooks) {
        lines.push(`export * from './hooks/${hook}';`);
      }
    }

    // Add lib exports
    if (exportConfig.lib) {
      for (const lib of exportConfig.lib) {
        lines.push(`export * from './lib/${lib}';`);
      }
    }

    fs.writeFileSync(indexPath, lines.join('\n') + '\n');
    result.files.push(indexPath);
    result.success = true;
  } catch (error) {
    result.errors.push(error);
  }

  return result;
}

/**
 * Register Prisma schema additions from plugin
 *
 * Plugins can provide partial Prisma schemas that get merged into
 * the main schema. This registers the schema location in a central
 * config file that the integrator reads during generation.
 *
 * @param {Object} options - Merge options
 * @param {string} options.pluginName - Plugin name
 * @param {string} options.projectDir - Target project directory
 * @param {string} options.schemaFile - Path to plugin's schema file (relative to plugin folder)
 * @returns {SDKResult} Result
 */
export async function registerPrismaSchema(options) {
  const { pluginName, projectDir, schemaFile } = options;

  const result = {
    success: false,
    files: [],
    warnings: [],
    errors: []
  };

  try {
    const normalizedSchemaFile = normalizeSchemaRegistrationPath(schemaFile);
    const pluginSchemaPath = path.join(projectDir, 'plugins', pluginName, normalizedSchemaFile);

    // Verify schema file exists
    if (!fs.existsSync(pluginSchemaPath)) {
      // Schema may not exist yet if templates haven't been copied
      // This is a warning, not an error - the integrator will handle missing files
      result.warnings.push(`Schema file not found yet: ${pluginSchemaPath}`);
    } else {
      validateCommunitySchemaNamespace(pluginSchemaPath, pluginName, result);
    }

    // Register in central config file for integrator to read
    const configDir = path.join(projectDir, 'plugins', '.config');
    const prismaConfigFile = path.join(configDir, 'prisma-schemas.json');

    fs.mkdirSync(configDir, { recursive: true });

    // Load existing config or create new
    let prismaConfig = { schemas: {} };
    if (fs.existsSync(prismaConfigFile)) {
      prismaConfig = JSON.parse(fs.readFileSync(prismaConfigFile, 'utf-8'));
    }

    // Register this plugin's schema with full path info
    prismaConfig.schemas[pluginName] = {
      file: normalizedSchemaFile,
      fullPath: pluginSchemaPath,
      registeredAt: new Date().toISOString()
    };

    fs.writeFileSync(prismaConfigFile, JSON.stringify(prismaConfig, null, 2));
    result.files.push(prismaConfigFile);

    // Also update plugin manifest for reference
    const manifestPath = path.join(projectDir, 'plugins', pluginName, 'manifest.json');

    if (fs.existsSync(manifestPath)) {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
      manifest.prismaSchema = normalizedSchemaFile;
      fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
      result.files.push(manifestPath);
    }

    result.success = true;
  } catch (error) {
    result.errors.push(error);
  }

  return result;
}

/**
 * Generate provider wrapper injection config
 *
 * Plugins often need to wrap the app with providers (context, theme, etc.).
 * This function generates a config file that the framework generator uses
 * to inject providers into app/providers.tsx
 *
 * @param {Object} options - Provider options
 * @param {string} options.pluginName - Plugin name
 * @param {string} options.projectDir - Target project directory
 * @param {Object} options.provider - Provider configuration
 * @param {string} options.provider.name - Provider component name
 * @param {string} options.provider.import - Import path
 * @param {Object} [options.provider.props] - Props to pass to provider
 * @param {number} [options.provider.order] - Provider nesting order (higher = outer)
 * @returns {SDKResult} Result
 */
export async function registerProvider(options) {
  const { pluginName, projectDir, provider } = options;

  const result = {
    success: false,
    files: [],
    warnings: [],
    errors: []
  };

  try {
    const configDir = path.join(projectDir, 'plugins', '.config');
    const providersFile = path.join(configDir, 'providers.json');

    fs.mkdirSync(configDir, { recursive: true });

    // Load existing providers config or create new
    let providersConfig = { providers: [] };
    if (fs.existsSync(providersFile)) {
      providersConfig = JSON.parse(fs.readFileSync(providersFile, 'utf-8'));
    }

    // Add/update this plugin's provider
    const existingIndex = providersConfig.providers.findIndex(
      p => p.pluginName === pluginName && p.name === provider.name
    );

    const providerEntry = {
      pluginName,
      name: provider.name,
      import: provider.import || `@/plugins/${pluginName}`,
      props: provider.props || {},
      order: provider.order || 0
    };

    if (existingIndex >= 0) {
      providersConfig.providers[existingIndex] = providerEntry;
    } else {
      providersConfig.providers.push(providerEntry);
    }

    // Sort by order (descending - higher order wraps outer)
    providersConfig.providers.sort((a, b) => b.order - a.order);

    fs.writeFileSync(providersFile, JSON.stringify(providersConfig, null, 2));
    result.files.push(providersFile);
    result.success = true;
  } catch (error) {
    result.errors.push(error);
  }

  return result;
}

/**
 * Register CSS variables/additions from plugin
 *
 * @param {Object} options - CSS options
 * @param {string} options.pluginName - Plugin name
 * @param {string} options.projectDir - Target project directory
 * @param {Object} options.css - CSS configuration
 * @param {Object} [options.css.variables] - CSS variables to add to :root
 * @param {string} [options.css.file] - CSS file to include
 * @returns {SDKResult} Result
 */
export async function registerCSS(options) {
  const { pluginName, projectDir, css } = options;

  const result = {
    success: false,
    files: [],
    warnings: [],
    errors: []
  };

  try {
    const configDir = path.join(projectDir, 'plugins', '.config');
    const cssFile = path.join(configDir, 'css.json');

    fs.mkdirSync(configDir, { recursive: true });

    // Load existing CSS config or create new
    let cssConfig = { plugins: {} };
    if (fs.existsSync(cssFile)) {
      cssConfig = JSON.parse(fs.readFileSync(cssFile, 'utf-8'));
    }

    // Add/update this plugin's CSS config
    cssConfig.plugins[pluginName] = {
      variables: css.variables || {},
      file: css.file || null
    };

    fs.writeFileSync(cssFile, JSON.stringify(cssConfig, null, 2));
    result.files.push(cssFile);
    result.success = true;
  } catch (error) {
    result.errors.push(error);
  }

  return result;
}

/**
 * Framework-aware helper functions for multi-framework support
 * These help plugins generate code that works across different frameworks
 */
export const frameworkHelpers = {
  /**
   * Get framework-specific import syntax
   */
  getImportSyntax(framework, module, exports = []) {
    switch (framework) {
    case 'next':
    case 'remix':
    case 'react':
      if (exports.length > 0) {
        return `import { ${exports.join(', ')} } from '${module}';`;
      }
      return `import ${module} from '${module}';`;
    case 'nuxt':
      return `// ${module} is auto-imported in Nuxt`;
    case 'sveltekit':
      if (exports.length > 0) {
        return `import { ${exports.join(', ')} } from '${module}';`;
      }
      return `import ${module} from '${module}';`;
    case 'astro':
      if (exports.length > 0) {
        return `import { ${exports.join(', ')} } from '${module}';`;
      }
      return `import ${module} from '${module}';`;
    case 'fresh':
      if (exports.length > 0) {
        return `import { ${exports.join(', ')} } from '${module}';`;
      }
      return `import ${module} from '${module}';`;
    case 'hono':
      return `import { ${exports.join(', ')} } from '${module}';`;
    default:
      if (exports.length > 0) {
        return `import { ${exports.join(', ')} } from '${module}';`;
      }
      return `import ${module} from '${module}';`;
    }
  },

  /**
   * Get provider wrapping pattern for each framework
   */
  getProviderPattern(framework) {
    switch (framework) {
    case 'next':
      return {
        type: 'react-context',
        location: 'app/providers.tsx',
        syntax: 'context-provider',
        wrapper: (name, props) => `<${name} {...${JSON.stringify(props)}}>`
      };
    case 'remix':
      return {
        type: 'react-context',
        location: 'app/root.tsx',
        syntax: 'context-provider',
        wrapper: (name, props) => `<${name} {...${JSON.stringify(props)}}>`
      };
    case 'react':
      return {
        type: 'react-context',
        location: 'src/providers.tsx',
        syntax: 'context-provider',
        wrapper: (name, props) => `<${name} {...${JSON.stringify(props)}}>`
      };
    case 'nuxt':
      return {
        type: 'nuxt-plugin',
        location: 'plugins/[name].ts',
        syntax: 'nuxt-plugin',
        wrapper: (name, props) => `nuxtApp.use(${name}, ${JSON.stringify(props)})`
      };
    case 'sveltekit':
      return {
        type: 'svelte-context',
        location: 'src/lib/contexts/[name].ts',
        syntax: 'svelte-context',
        wrapper: (name, props) => `setContext('${name}', ${JSON.stringify(props)})`
      };
    case 'astro':
      return {
        type: 'astro-integration',
        location: 'astro.config.mjs',
        syntax: 'astro-integration',
        wrapper: (name, props) => `${name}(${JSON.stringify(props)})`
      };
    case 'fresh':
      return {
        type: 'fresh-middleware',
        location: 'src/middleware.ts',
        syntax: 'fresh-provider',
        wrapper: (name, props) => `provider(${name}, ${JSON.stringify(props)})`
      };
    case 'hono':
      return {
        type: 'hono-middleware',
        location: 'src/middleware.ts',
        syntax: 'hono-middleware',
        wrapper: (name, props) => `app.use(${name}, ${JSON.stringify(props)})`
      };
    default:
      return {
        type: 'react-context',
        location: 'app/providers.tsx',
        syntax: 'context-provider',
        wrapper: (name, props) => `<${name} {...${JSON.stringify(props)}}>`
      };
    }
  },

  /**
   * Get API route file path pattern for each framework
   */
  getAPIRoutePattern(framework, route) {
    switch (framework) {
    case 'next':
      // app/api/[route]/route.ts
      return `app/api/${route}/route.ts`;
    case 'remix': {
      // app/routes/api.[route].ts
      const routeName = route.replace(/\//g, '.');
      return `app/routes/api.${routeName}.ts`;
    }
    case 'nuxt':
      // server/api/[route].ts
      return `server/api/${route}.ts`;
    case 'sveltekit':
      // src/routes/api/[route]/+server.ts
      return `src/routes/api/${route}/+server.ts`;
    case 'astro':
      // src/pages/api/[route].ts
      return `src/pages/api/${route}.ts`;
    case 'fresh':
      // routes/api/[route].ts
      return `routes/api/${route}.ts`;
    case 'hono':
      // routes/api/[route].ts
      return `routes/api/${route}.ts`;
    default:
      return `app/api/${route}/route.ts`;
    }
  },

  /**
   * Get CSS import statement for each framework
   */
  getCSSImport(framework, cssFile) {
    switch (framework) {
    case 'next':
    case 'remix':
    case 'react':
      return `import '${cssFile}';`;
    case 'nuxt':
      return '// CSS automatically imported in Nuxt';
    case 'sveltekit':
      return `import '${cssFile}';`;
    case 'astro':
      return `import '${cssFile}';`;
    case 'fresh':
      return `import '${cssFile}';`;
    case 'hono':
      return `import '${cssFile}';`;
    default:
      return `import '${cssFile}';`;
    }
  },

  /**
   * Get SSR data fetching pattern
   */
  getSSRPattern(framework) {
    switch (framework) {
    case 'next':
      return {
        type: 'async-component',
        syntax: 'async function Page() { const data = await fetch() }'
      };
    case 'remix':
      return {
        type: 'loader',
        syntax: 'export const loader = async ({ request }) => { return json(data) }'
      };
    case 'nuxt':
      return {
        type: 'useAsyncData',
        syntax: 'const { data } = await useAsyncData(async () => await fetch())'
      };
    case 'sveltekit':
      return {
        type: 'load-function',
        syntax: 'export async function load({ fetch }) { return { data } }'
      };
    case 'astro':
      return {
        type: 'frontmatter',
        syntax: '---\nconst data = await Astro.fetch()\n---'
      };
    case 'fresh':
      return {
        type: 'handler-args',
        syntax: 'export async function handler(req, ctx) { return Response.json(data) }'
      };
    case 'hono':
      return {
        type: 'handler',
        syntax: 'app.get("/api", async (c) => c.json(data))'
      };
    default:
      return {
        type: 'async-component',
        syntax: 'async function Page() { const data = await fetch() }'
      };
    }
  },

  /**
   * Get component export pattern
   */
  getComponentExport(framework, componentName) {
    switch (framework) {
    case 'next':
    case 'react':
    case 'remix':
      return `export default function ${componentName}()`;
    case 'nuxt':
      return '<script setup>\n// Nuxt auto-imports components\n</script>';
    case 'sveltekit':
      return '<script>\nexport let props;\n</script>';
    case 'astro':
      return `---\nconst ${componentName} = Astro.component();\n---`;
    case 'fresh':
      return `export default function ${componentName}(props)`;
    case 'hono':
      return `export function ${componentName}(c)`;
    default:
      return `export default function ${componentName}()`;
    }
  }
};

/**
 * Register admin menu for this plugin
 *
 * @param {Object} options - Menu options
 * @param {string} options.pluginName - Plugin name
 * @param {string} options.projectDir - Target project directory
 * @param {Object} options.menu - Menu configuration
 * @param {string} options.menu.id - Menu item ID (unique)
 * @param {string} options.menu.label - Display label
 * @param {string} options.menu.href - Link href
 * @param {string} [options.menu.icon] - Lucide icon name
 * @param {number} [options.menu.order] - Sort order (lower = higher)
 * @param {Array} [options.menu.children] - Child menu items
 * @returns {SDKResult} Result
 */
export async function registerAdminMenu(options) {
  const { pluginName, projectDir, menu } = options;

  const result = {
    success: false,
    files: [],
    warnings: [],
    errors: []
  };

  try {
    const configDir = path.join(projectDir, 'plugins', '.config');
    const menusFile = path.join(configDir, 'admin-menus.json');

    fs.mkdirSync(configDir, { recursive: true });

    // Load existing menus config or create new
    let menusConfig = { menus: [] };
    if (fs.existsSync(menusFile)) {
      menusConfig = JSON.parse(fs.readFileSync(menusFile, 'utf-8'));
    }

    // Add/update this plugin's menu
    const existingIndex = menusConfig.menus.findIndex(m => m.id === menu.id);

    const menuEntry = {
      id: menu.id,
      pluginName,
      label: menu.label,
      href: menu.href,
      icon: menu.icon || 'LayoutDashboard',
      order: menu.order || 999,
      children: menu.children || []
    };

    if (existingIndex >= 0) {
      menusConfig.menus[existingIndex] = menuEntry;
    } else {
      menusConfig.menus.push(menuEntry);
    }

    fs.writeFileSync(menusFile, JSON.stringify(menusConfig, null, 2));
    result.files.push(menusFile);
    result.success = true;
  } catch (error) {
    result.errors.push(error);
  }

  return result;
}

/**
 * Register plugin settings schema
 *
 * @param {Object} options - Settings options
 * @param {string} options.pluginName - Plugin name
 * @param {string} options.projectDir - Target project directory
 * @param {Object} options.settings - Settings configuration
 * @param {string} options.settings.title - Settings page title
 * @param {string} options.settings.description - Settings page description
 * @param {Array} options.settings.schema - Settings schema array
 * @returns {SDKResult} Result
 */
export async function registerSettings(options) {
  const { pluginName, projectDir, settings } = options;

  const result = {
    success: false,
    files: [],
    warnings: [],
    errors: []
  };

  try {
    const configDir = path.join(projectDir, 'plugins', '.config');
    const settingsFile = path.join(configDir, 'settings.json');

    fs.mkdirSync(configDir, { recursive: true });

    // Load existing settings config or create new
    let settingsConfig = { plugins: {} };
    if (fs.existsSync(settingsFile)) {
      settingsConfig = JSON.parse(fs.readFileSync(settingsFile, 'utf-8'));
    }

    // Add/update this plugin's settings
    settingsConfig.plugins[pluginName] = settings;

    fs.writeFileSync(settingsFile, JSON.stringify(settingsConfig, null, 2));
    result.files.push(settingsFile);
    result.success = true;
  } catch (error) {
    result.errors.push(error);
  }

  return result;
}

/**
 * Track installed plugin for management
 *
 * Creates/updates the installed plugins manifest that tracks:
 * - Which plugins are installed
 * - What files they created
 * - Plugin version and checksums
 *
 * @param {Object} options - Tracking options
 * @param {string} options.pluginName - Plugin name
 * @param {string} options.projectDir - Target project directory
 * @param {string} options.version - Plugin version
 * @param {string[]} options.files - List of files created by plugin
 * @param {Object} [options.config] - Plugin configuration used
 * @returns {SDKResult} Result
 */
export async function trackInstalledPlugin(options) {
  const { pluginName, projectDir, version, files, config = {} } = options;

  const result = {
    success: false,
    files: [],
    warnings: [],
    errors: []
  };

  try {
    const manifestPath = path.join(projectDir, 'plugins', 'installed.json');

    // Load existing manifest or create new
    let manifest = { version: '1.0.0', plugins: {} };
    if (fs.existsSync(manifestPath)) {
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    }

    // Calculate checksum of generated files
    const checksum = calculateFilesChecksum(files);

    // Track this plugin
    manifest.plugins[pluginName] = {
      version,
      installedAt: new Date().toISOString(),
      files: files.map(f => path.relative(projectDir, f)),
      config,
      checksum
    };

    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    result.files.push(manifestPath);
    result.success = true;
  } catch (error) {
    result.errors.push(error);
  }

  return result;
}

/**
 * Calculate checksum of multiple files
 * @param {string[]} files - File paths
 * @returns {string} Combined checksum
 */
function calculateFilesChecksum(files) {
  const hash = crypto.createHash('sha256');

  for (const file of files.sort()) {
    if (fs.existsSync(file)) {
      hash.update(fs.readFileSync(file));
    }
  }

  return hash.digest('hex').slice(0, 16);
}

/**
 * Get installed plugins info
 *
 * @param {string} projectDir - Project directory
 * @returns {Object|null} Installed plugins manifest or null
 */
export function getInstalledPlugins(projectDir) {
  const manifestPath = path.join(projectDir, 'plugins', 'installed.json');

  if (fs.existsSync(manifestPath)) {
    return JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  }

  return null;
}

/**
 * Check if a plugin is installed
 *
 * @param {string} projectDir - Project directory
 * @param {string} pluginName - Plugin name
 * @returns {boolean}
 */
export function isPluginInstalled(projectDir, pluginName) {
  const manifest = getInstalledPlugins(projectDir);
  return manifest?.plugins?.[pluginName] != null;
}

/**
 * Uninstall a plugin (remove its files)
 *
 * @param {Object} options - Uninstall options
 * @param {string} options.pluginName - Plugin name
 * @param {string} options.projectDir - Project directory
 * @returns {SDKResult} Result
 */
export async function uninstallPlugin(options) {
  const { pluginName, projectDir } = options;

  const result = {
    success: false,
    files: [],
    warnings: [],
    errors: []
  };

  try {
    const manifest = getInstalledPlugins(projectDir);

    if (!manifest?.plugins?.[pluginName]) {
      throw new PluginSDKError(`Plugin not installed: ${pluginName}`, 'PLUGIN_NOT_INSTALLED');
    }

    const pluginInfo = manifest.plugins[pluginName];

    // Remove plugin files
    for (const file of pluginInfo.files) {
      const fullPath = path.join(projectDir, file);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
        result.files.push(fullPath);
      }
    }

    // Remove plugin directory
    const pluginDir = path.join(projectDir, 'plugins', pluginName);
    if (fs.existsSync(pluginDir)) {
      fs.rmSync(pluginDir, { recursive: true });
    }

    // Update manifest
    delete manifest.plugins[pluginName];
    const manifestPath = path.join(projectDir, 'plugins', 'installed.json');
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

    // Clean up provider config
    const providersFile = path.join(projectDir, 'plugins', '.config', 'providers.json');
    if (fs.existsSync(providersFile)) {
      const providersConfig = JSON.parse(fs.readFileSync(providersFile, 'utf-8'));
      providersConfig.providers = providersConfig.providers.filter(
        p => p.pluginName !== pluginName
      );
      fs.writeFileSync(providersFile, JSON.stringify(providersConfig, null, 2));
    }

    // Clean up CSS config
    const cssFile = path.join(projectDir, 'plugins', '.config', 'css.json');
    if (fs.existsSync(cssFile)) {
      const cssConfig = JSON.parse(fs.readFileSync(cssFile, 'utf-8'));
      delete cssConfig.plugins[pluginName];
      fs.writeFileSync(cssFile, JSON.stringify(cssConfig, null, 2));
    }

    result.success = true;
  } catch (error) {
    result.errors.push(error);
  }

  return result;
}

// ============================================================================
// FRAMEWORK DETECTION & MITOSIS SUPPORT
// ============================================================================

/**
 * Detect the framework used by a project
 * @param {string} projectDir - Project directory
 * @returns {string} - Framework name (next, nuxt, svelte, remix, solid)
 */
export function detectFramework(projectDir) {
  return detectFw(projectDir);
}

/**
 * Get framework-specific patterns for code generation
 * @param {string} framework - Framework name
 * @returns {object} - Framework patterns object
 */
export { getPatterns, getMitosisTarget, getSupportedFrameworks };

/**
 * Copy compiled Mitosis components for the target framework
 *
 * If a plugin has Mitosis components in `src/`, they get compiled to
 * `compiled/{react,vue,svelte,solid}/`. This function copies the
 * correct compiled version to the project.
 *
 * @param {Object} options - Options
 * @param {string} options.pluginDir - Plugin directory
 * @param {string} options.pluginName - Plugin name
 * @param {string} options.projectDir - Target project directory
 * @param {string} options.framework - Target framework
 * @returns {SDKResult} Result
 */
export async function copyCompiledComponents(options) {
  const { pluginDir, pluginName, projectDir, framework } = options;

  const result = {
    success: false,
    files: [],
    warnings: [],
    errors: []
  };

  try {
    const target = getMitosisTarget(framework);
    const compiledDir = path.join(pluginDir, 'compiled', target);

    if (!fs.existsSync(compiledDir)) {
      // No compiled components - this is okay, plugin may not use Mitosis
      result.warnings.push(`No compiled components for ${framework} (target: ${target})`);
      result.success = true;
      return result;
    }

    const targetDir = path.join(projectDir, 'plugins', pluginName, 'components');
    const copiedFiles = await copyDirectoryRecursive(compiledDir, targetDir);

    result.files = copiedFiles;
    result.success = true;
  } catch (error) {
    result.errors.push(error);
  }

  return result;
}

/**
 * Copy templates with framework-specific handling
 *
 * Enhanced version of copyTemplates that:
 * 1. Copies base templates
 * 2. Overlays framework-specific templates if they exist
 * 3. Copies compiled Mitosis components for the target framework
 *
 * @param {Object} options - Options
 * @param {string} options.pluginDir - Plugin directory
 * @param {string} options.pluginName - Plugin name
 * @param {string} options.projectDir - Target project directory
 * @param {string} options.framework - Target framework (auto-detected if not provided)
 * @param {string} [options.templatesDir='templates'] - Templates folder name
 * @returns {SDKResult} Result
 */
export async function copyTemplatesForFramework(options) {
  const {
    pluginDir,
    pluginName,
    projectDir,
    framework: providedFramework,
    templatesDir = 'templates'
  } = options;

  const result = {
    success: false,
    files: [],
    warnings: [],
    errors: []
  };

  try {
    // Detect framework if not provided
    const framework = providedFramework || detectFramework(projectDir);
    const sourceDir = path.join(pluginDir, templatesDir);
    const overlayDirs = fs.existsSync(sourceDir)
      ? new Set(
        fs.readdirSync(sourceDir, { withFileTypes: true })
          .filter((entry) => entry.isDirectory() && entry.name.startsWith('_'))
          .map((entry) => entry.name)
      )
      : undefined;

    // 1. Copy base templates
    const baseResult = await copyTemplates({
      pluginDir,
      pluginName,
      projectDir,
      templatesDir,
      skipEntries: overlayDirs
    });

    if (!baseResult.success) {
      result.errors.push(...baseResult.errors);
      return result;
    }
    result.files.push(...baseResult.files);

    // 2. Check for framework-specific templates overlay
    const frameworkTemplatesDir = path.join(pluginDir, templatesDir, `_${framework}`);
    if (fs.existsSync(frameworkTemplatesDir)) {
      const targetDir = path.join(projectDir, 'plugins', pluginName);
      const overlayFiles = await copyDirectoryRecursive(frameworkTemplatesDir, targetDir);
      result.files.push(...overlayFiles);
    }

    // 3. Copy compiled Mitosis components if they exist
    const compiledResult = await copyCompiledComponents({
      pluginDir,
      pluginName,
      projectDir,
      framework
    });
    result.files.push(...compiledResult.files);
    result.warnings.push(...compiledResult.warnings);

    result.success = true;
  } catch (error) {
    result.errors.push(error);
  }

  return result;
}

/**
 * Register API routes with framework-specific path handling
 *
 * @param {Object} options - Options
 * @param {string} options.pluginName - Plugin name
 * @param {string} options.projectDir - Target project directory
 * @param {string[]} options.routes - List of API routes
 * @param {string} [options.framework] - Target framework (auto-detected if not provided)
 * @returns {SDKResult} Result
 */
export async function registerAPIRoutesForFramework(options) {
  const { pluginName, projectDir, routes, framework: providedFramework } = options;

  const framework = providedFramework || detectFramework(projectDir);
  const patterns = getPatterns(framework);
  const resolveRoutePath = patterns.apiRoute?.path || patterns.resourceRoute?.path;

  const result = {
    success: false,
    files: [],
    warnings: [],
    errors: []
  };

  try {
    if (typeof resolveRoutePath !== 'function') {
      result.errors.push(new Error(`No API route pattern available for framework: ${framework}`));
      return result;
    }

    for (const route of routes) {
      const normalizedRoute = route.startsWith('/') ? route : `/${route}`;

      // Get framework-specific route path
      const routePath = resolveRoutePath(normalizedRoute);
      const fullPath = path.join(projectDir, routePath);

      // Calculate import path to plugin's API route based on actual plugin layout
      const pluginRoute = normalizedRoute.replace(/^\//, '');
      const appApiRoutePath = path.join(
        projectDir,
        'plugins',
        pluginName,
        'app',
        'api',
        pluginRoute,
        'route.ts'
      );
      const pluginApiRoutePath = path.join(
        projectDir,
        'plugins',
        pluginName,
        'api',
        pluginRoute,
        'route.ts'
      );

      const routeImportBase = fs.existsSync(appApiRoutePath)
        ? `plugins/${pluginName}/app/api/${pluginRoute}/route`
        : fs.existsSync(pluginApiRoutePath)
          ? `plugins/${pluginName}/api/${pluginRoute}/route`
          : `plugins/${pluginName}/api/${pluginRoute}/route`;

      // Generate re-export content based on framework
      let content;
      switch (framework) {
      case 'next':
        content = `// Auto-generated by plugin-sdk
export * from '@/${routeImportBase}';
`;
        break;
      case 'nuxt':
        content = `// Auto-generated by plugin-sdk
import handler from '~/${routeImportBase}';
export default handler;
`;
        break;
      case 'svelte':
        content = `// Auto-generated by plugin-sdk
export * from '$lib/../${routeImportBase}';
`;
        break;
      case 'sveltekit':
        content = `// Auto-generated by plugin-sdk
export * from '$lib/../${routeImportBase}';
`;
        break;
      case 'remix':
        content = `// Auto-generated by plugin-sdk
export * from '~/${routeImportBase}';
`;
        break;
      case 'solid':
        content = `// Auto-generated by plugin-sdk
export * from '~/${routeImportBase}';
`;
        break;
      default:
        content = `// Auto-generated by plugin-sdk
export * from '@/${routeImportBase}';
`;
      }

      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, content);
      result.files.push(fullPath);
    }

    result.success = true;
  } catch (error) {
    result.errors.push(error);
  }

  return result;
}

/**
 * Register provider with framework-specific pattern
 *
 * @param {Object} options - Options
 * @param {string} options.pluginName - Plugin name
 * @param {string} options.projectDir - Target project directory
 * @param {Object} options.provider - Provider configuration
 * @param {string} [options.framework] - Target framework
 * @returns {SDKResult} Result
 */
export async function registerProviderForFramework(options) {
  const { pluginName, projectDir, provider, framework: providedFramework } = options;

  const framework = providedFramework || detectFramework(projectDir);
  const wrapper = generateProviderWrapper(framework, {
    name: provider.name,
    importPath: provider.import || `@/plugins/${pluginName}`,
    props: provider.props
  });

  const result = {
    success: false,
    files: [],
    warnings: [],
    errors: []
  };

  try {
    const configDir = path.join(projectDir, 'plugins', '.config');
    const providersFile = path.join(configDir, 'providers.json');

    fs.mkdirSync(configDir, { recursive: true });

    // Load existing providers config or create new
    let providersConfig = { providers: [], framework };
    if (fs.existsSync(providersFile)) {
      providersConfig = JSON.parse(fs.readFileSync(providersFile, 'utf-8'));
    }
    providersConfig.framework = framework;

    // Add provider with framework-specific info
    const existingIndex = providersConfig.providers.findIndex(
      p => p.pluginName === pluginName && p.name === provider.name
    );

    const providerEntry = {
      pluginName,
      name: provider.name,
      import: provider.import || `@/plugins/${pluginName}`,
      props: provider.props || {},
      order: provider.order || 0,
      framework,
      wrapper
    };

    if (existingIndex >= 0) {
      providersConfig.providers[existingIndex] = providerEntry;
    } else {
      providersConfig.providers.push(providerEntry);
    }

    // Sort by order
    providersConfig.providers.sort((a, b) => b.order - a.order);

    fs.writeFileSync(providersFile, JSON.stringify(providersConfig, null, 2));
    result.files.push(providersFile);

    // For Nuxt, also create a plugin file
    if (framework === 'nuxt' && wrapper.pluginContent) {
      const pluginPath = path.join(projectDir, wrapper.pluginPath);
      fs.mkdirSync(path.dirname(pluginPath), { recursive: true });
      fs.writeFileSync(pluginPath, wrapper.pluginContent);
      result.files.push(pluginPath);
    }

    result.success = true;
  } catch (error) {
    result.errors.push(error);
  }

  return result;
}

/**
 * Check if a plugin has Mitosis source components
 * @param {string} pluginDir - Plugin directory
 * @returns {boolean}
 */
export function hasMitosisComponents(pluginDir) {
  const srcDir = path.join(pluginDir, 'src');
  if (!fs.existsSync(srcDir)) return false;

  function checkDir(dir) {
    const items = fs.readdirSync(dir, { withFileTypes: true });
    for (const item of items) {
      if (item.isDirectory()) {
        if (checkDir(path.join(dir, item.name))) return true;
      } else if (item.name.endsWith('.lite.tsx')) {
        return true;
      }
    }
    return false;
  }

  return checkDir(srcDir);
}

/**
 * Get list of Mitosis components in a plugin
 * @param {string} pluginDir - Plugin directory
 * @returns {string[]} - List of component file paths
 */
export function getMitosisComponents(pluginDir) {
  const srcDir = path.join(pluginDir, 'src');
  if (!fs.existsSync(srcDir)) return [];

  const components = [];

  function scanDir(dir) {
    const items = fs.readdirSync(dir, { withFileTypes: true });
    for (const item of items) {
      const fullPath = path.join(dir, item.name);
      if (item.isDirectory()) {
        scanDir(fullPath);
      } else if (item.name.endsWith('.lite.tsx')) {
        components.push(fullPath);
      }
    }
  }

  scanDir(srcDir);
  return components;
}

// Default export for convenience
export default {
  copyTemplates,
  copyTemplatesForFramework,
  copyCompiledComponents,
  registerAPIRoutes,
  registerAPIRoutesForFramework,
  generateExports,
  registerPrismaSchema,
  registerProvider,
  registerProviderForFramework,
  registerCSS,
  registerAdminMenu,
  registerSettings,
  trackInstalledPlugin,
  getInstalledPlugins,
  isPluginInstalled,
  uninstallPlugin,
  detectFramework,
  getPatterns,
  getMitosisTarget,
  getSupportedFrameworks,
  hasMitosisComponents,
  getMitosisComponents,
  PluginSDKError,
  frameworkHelpers
};
