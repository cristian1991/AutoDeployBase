/**
 * Admin Dashboard Plugin Generator
 *
 * Core plugin that provides admin functionality for all generated projects.
 * Includes:
 * - Admin layout with sidebar navigation
 * - Dashboard overview page
 * - User management pages
 * - Plugin management pages
 * - Settings pages
 * - Dynamic settings form renderer
 * - Plugin menu/settings registration system
 *
 * This plugin is ALWAYS included in generated projects.
 */

import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import sdk from '../../../core/plugin-sdk.js';

// Fallback __dirname for when not using context.pluginPath
let __dirname;
try {
  const __filename = fileURLToPath(import.meta.url);
  __dirname = path.dirname(__filename);
} catch (e) {
  __dirname = null; // Will use context.pluginPath instead
}

// Plugin metadata
const PLUGIN_NAME = 'admin-dashboard';
const PLUGIN_VERSION = '1.0.0';

/**
 * Generate admin dashboard files in the target project
 *
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @param {string} context.projectPath - Target project directory
 * @returns {Promise<Object>} Generation result
 */
export async function generate(config, context) {
  const { projectPath, pluginPath, framework = 'next' } = context;
  const allFiles = [];
  const warnings = [];

  // Use pluginPath from context (preferred) or fallback to __dirname
  const pluginDir = pluginPath || __dirname;

  if (!pluginDir) {
    throw new Error('Plugin directory not available. Ensure pluginPath is passed in context.');
  }

  console.log('Generating Admin Dashboard...');

  // Step 1: Copy template files to project
  const copyResult = await sdk.copyTemplates({
    pluginDir: pluginDir,
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    templatesDir: 'templates',
    skipEntries: framework === 'astro' ? new Set(['_astro']) : undefined
  });

  if (!copyResult.success) {
    throw new Error(
      `Failed to copy templates: ${copyResult.errors.map(e => e.message).join(', ')}`
    );
  }
  allFiles.push(...copyResult.files);

    if (framework === 'astro') {
      const astroRouteFiles = [
      ['admin', 'users', 'route.ts'],
      ['admin', 'users', '[id]', 'route.ts'],
      ['admin', 'settings', 'route.ts'],
      ['admin', 'plugins', 'route.ts'],
      ['admin', 'plugins', '[slug]', 'route.ts'],
      ['admin', 'plugins', 'marketplace', 'route.ts'],
      ['admin', 'plugins', 'marketplace', 'install', 'route.ts']
    ];

      for (const segments of astroRouteFiles) {
        const source = path.join(pluginDir, 'templates', '_astro', 'api', ...segments);
        const target = path.join(projectPath, 'plugins', PLUGIN_NAME, 'api', ...segments);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, fs.readFileSync(source, 'utf8'));
        allFiles.push(target);
      }

      const astroPagePath = path.join(projectPath, 'src', 'pages', 'admin.astro');
      fs.mkdirSync(path.dirname(astroPagePath), { recursive: true });
      fs.writeFileSync(astroPagePath, fs.readFileSync(path.join(pluginDir, 'templates', '_astro', 'pages', 'admin.astro'), 'utf8'));
      allFiles.push(astroPagePath);
    }

  // Step 2: Register API routes
  const adminRoutes = [
    'admin/users',
    'admin/users/[id]',
    'admin/settings',
    'admin/plugins',
    'admin/plugins/[slug]',
    'admin/plugins/marketplace',
    'admin/plugins/marketplace/install'
  ];

  const routesResult = framework === 'astro'
    ? await registerAstroAdminDashboardRoutes({ pluginName: PLUGIN_NAME, projectDir: projectPath, routes: adminRoutes })
    : await sdk.registerAPIRoutes({
      pluginName: PLUGIN_NAME,
      projectDir: projectPath,
      routes: adminRoutes
    });

  if (routesResult.success) {
    allFiles.push(...routesResult.files);
  } else {
    warnings.push('Failed to register some API routes');
  }

  // Step 3: Generate barrel exports
  const exportsResult = await sdk.generateExports({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    exports: {
      components: ['admin'],
      lib: ['admin']
    }
  });

  if (exportsResult.success) {
    allFiles.push(...exportsResult.files);
  }

  // Step 4: Register admin menus from manifest
  const manifest = JSON.parse(fs.readFileSync(path.join(pluginDir, 'manifest.json'), 'utf-8'));

  for (const menu of manifest.adminMenus || []) {
    await sdk.registerAdminMenu({
      pluginName: PLUGIN_NAME,
      projectDir: projectPath,
      menu
    });
  }

  // Step 5: Register settings schema
  if (manifest.settings) {
    await sdk.registerSettings({
      pluginName: PLUGIN_NAME,
      projectDir: projectPath,
      settings: manifest.settings
    });
  }

  // Step 6: Register CSS variables for admin theme
  await sdk.registerCSS({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    css: {
      variables: {
        '--admin-sidebar-width': '260px',
        '--admin-sidebar-collapsed-width': '64px',
        '--admin-header-height': '64px',
        '--admin-bg': '#f8fafc',
        '--admin-sidebar-bg': '#1e293b',
        '--admin-sidebar-text': '#94a3b8',
        '--admin-sidebar-active': '#3b82f6',
        '--admin-card-bg': '#ffffff',
        '--admin-border': '#e2e8f0'
      }
    }
  });

  // Step 7: Register Prisma schema additions
  await sdk.registerPrismaSchema({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    schemaFile: 'prisma/schema.prisma'
  });

  // Step 8: Track installed plugin
  await sdk.trackInstalledPlugin({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    version: PLUGIN_VERSION,
    files: allFiles,
    config: {}
  });

  console.log(`Admin Dashboard generated: ${allFiles.length} files`);

  return {
    success: true,
    files: allFiles,
    warnings,
    instructions: [
      'Admin panel available at /admin',
      'Default admin menus: Dashboard, Users, Purchases, Licenses, Plugins, Settings, Docs',
      'Other plugins can register menus via sdk.registerAdminMenu()'
    ]
  };
}

/**
 * Get plugin information
 */
export function getInfo() {
  return {
    name: PLUGIN_NAME,
    version: PLUGIN_VERSION,
    description: 'Core admin dashboard with user management and plugin settings',
    dependencies: ['lucide-react'],
    peerDependencies: {
      'next-auth': '^4.0.0'
    }
  };
}

export default { generate, getInfo };

async function registerAstroAdminDashboardRoutes({ pluginName, projectDir, routes }) {
  const result = { success: false, files: [], warnings: [], errors: [] };
  try {
    for (const route of routes) {
      const parts = route.split('/');
      const target = path.join(projectDir, 'src', 'pages', 'api', 'plugins', pluginName, ...parts) + '.ts';
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, `// Auto-generated by admin-dashboard generator\nexport * from '@/plugins/${pluginName}/api/${route}/route';\n`);
      result.files.push(target);
    }
    result.success = true;
  } catch (error) {
    result.errors.push(error);
  }
  return result;
}
