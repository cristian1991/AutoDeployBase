/**
 * Caching Plugin Generator
 *
 * This generator uses file-based templates instead of code-as-strings.
 * Templates are real TypeScript/React files with full IDE support.
 *
 * Structure:
 *   caching/
 *   ├── manifest.json
 *   ├── generator.js          # This file (orchestrator)
 *   └── templates/            # Real TypeScript/React files
 *       ├── lib/
 *       │   └── cache/
 *       │       ├── client.ts
 *       │       └── providers/
 *       │           ├── index.ts
 *       │           ├── memory.ts
 *       │           ├── redis.ts
 *       │           └── upstash.ts
 *       ├── middleware/
 *       │   ├── cache.ts
 *       │   └── rate-limit.ts
 *       ├── hooks/
 *       │   └── useCache.ts
 *       └── .env.cache.example
 */

import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import sdk from '../../../../core/plugin-sdk.js';
import { normalizeFrameworkName } from '../../../../core/framework-patterns/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Plugin metadata
const PLUGIN_NAME = 'feature-caching';
const PLUGIN_VERSION = '1.0.0';

/**
 * Generate caching plugin files in the target project
 *
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @param {string} context.projectPath - Target project directory
 * @returns {Promise<Object>} Generation result
 */
export async function generate(config, context) {
  const { projectPath } = context;
  const allFiles = [];
  const warnings = [];
  const framework = normalizeFrameworkName(config.framework || context?.framework || 'next');

  console.log('Generating Caching plugin...');

  // Step 1: Copy template files to isolated plugin folder
  const copyResult = await sdk.copyTemplates({
    pluginDir: __dirname,
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    templatesDir: 'templates'
  });

  if (!copyResult.success) {
    throw new Error(
      `Failed to copy templates: ${copyResult.errors.map(e => e.message).join(', ')}`
    );
  }
  allFiles.push(...copyResult.files);

  // Step 1b: Apply framework-specific adapter overrides for middleware/UI parity
  const pluginRoot = path.join(projectPath, 'plugins', PLUGIN_NAME);
  if (framework === 'remix') {
    const remixCache = fs.readFileSync(path.join(__dirname, 'templates', '_remix', 'middleware', 'cache.ts'), 'utf8');
    const remixRateLimit = fs.readFileSync(path.join(__dirname, 'templates', '_remix', 'middleware', 'rate-limit.ts'), 'utf8');
    fs.writeFileSync(path.join(pluginRoot, 'middleware', 'cache.ts'), remixCache);
    fs.writeFileSync(path.join(pluginRoot, 'middleware', 'rate-limit.ts'), remixRateLimit);
  }

  if (framework === 'nuxt') {
    const nuxtCache = fs.readFileSync(path.join(__dirname, 'templates', '_nuxt', 'middleware', 'cache.ts'), 'utf8');
    const nuxtRateLimit = fs.readFileSync(path.join(__dirname, 'templates', '_nuxt', 'middleware', 'rate-limit.ts'), 'utf8');
    const nuxtUseCache = fs.readFileSync(path.join(__dirname, 'templates', '_nuxt', 'hooks', 'useCache.ts'), 'utf8');
    fs.writeFileSync(path.join(pluginRoot, 'middleware', 'cache.ts'), nuxtCache);
    fs.writeFileSync(path.join(pluginRoot, 'middleware', 'rate-limit.ts'), nuxtRateLimit);
    fs.writeFileSync(path.join(pluginRoot, 'hooks', 'useCache.ts'), nuxtUseCache);
  }

  if (framework === 'svelte') {
    const svelteCache = fs.readFileSync(path.join(__dirname, 'templates', '_svelte', 'middleware', 'cache.ts'), 'utf8');
    const svelteRateLimit = fs.readFileSync(path.join(__dirname, 'templates', '_svelte', 'middleware', 'rate-limit.ts'), 'utf8');
    const svelteUseCache = fs.readFileSync(path.join(__dirname, 'templates', '_svelte', 'hooks', 'useCache.ts'), 'utf8');
    fs.writeFileSync(path.join(pluginRoot, 'middleware', 'cache.ts'), svelteCache);
    fs.writeFileSync(path.join(pluginRoot, 'middleware', 'rate-limit.ts'), svelteRateLimit);
    fs.writeFileSync(path.join(pluginRoot, 'hooks', 'useCache.ts'), svelteUseCache);
  }

  if (framework === 'astro') {
    const astroCache = fs.readFileSync(path.join(__dirname, 'templates', '_astro', 'middleware', 'cache.ts'), 'utf8');
    const astroRateLimit = fs.readFileSync(path.join(__dirname, 'templates', '_astro', 'middleware', 'rate-limit.ts'), 'utf8');
    fs.writeFileSync(path.join(pluginRoot, 'middleware', 'cache.ts'), astroCache);
    fs.writeFileSync(path.join(pluginRoot, 'middleware', 'rate-limit.ts'), astroRateLimit);
  }

  // Step 2: Generate barrel exports
  const exportsResult = await sdk.generateExports({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    exports: {
      'lib/cache': [
        'get',
        'set',
        'del',
        'has',
        'mget',
        'mset',
        'invalidatePattern',
        'clear',
        'getStats',
        'cached',
        'verifyCache'
      ],
      'lib/cache/providers': [
        'getProvider',
        'clearProviderCache',
        'MemoryProvider',
        'RedisProvider',
        'UpstashProvider'
      ],
      middleware: ['withCache', 'withRateLimit', 'checkRateLimit'],
      hooks: ['useCache']
    }
  });

  if (exportsResult.success) {
    allFiles.push(...exportsResult.files);
  }

  // Step 3: Register admin menu (if admin dashboard is installed)
  await sdk.registerAdminMenu({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    menu: {
      label: 'Cache',
      icon: 'Database',
      href: '/admin/cache',
      order: 60
    }
  });

  // Step 4: Register settings for admin panel
  await sdk.registerSettings({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    settings: {
      category: 'Performance',
      fields: [
        {
          key: 'CACHE_PROVIDER',
          label: 'Cache Provider',
          type: 'select',
          options: ['memory', 'redis', 'upstash'],
          default: 'memory'
        },
        {
          key: 'CACHE_TTL',
          label: 'Default TTL (seconds)',
          type: 'number',
          default: 3600
        },
        {
          key: 'REDIS_URL',
          label: 'Redis URL',
          type: 'text',
          placeholder: 'redis://localhost:6379',
          showIf: { CACHE_PROVIDER: 'redis' }
        }
      ]
    }
  });

  // Step 5: Track installed plugin
  await sdk.trackInstalledPlugin({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    version: PLUGIN_VERSION,
    files: allFiles,
    config: {
      provider: config.cacheProvider || 'memory'
    }
  });

  console.log(`Caching plugin generated: ${allFiles.length} files`);

  return {
    success: true,
    files: allFiles,
    warnings,
    instructions: [
      'Configure your cache provider in .env using .env.cache.example as reference',
      'For development: Use memory provider (default, no config needed)',
      'For production: Set CACHE_PROVIDER=redis or upstash with credentials',
      'Use withCache middleware for HTTP response caching',
      'Use withRateLimit middleware for rate limiting API routes'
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
    description: 'High-performance caching with multiple provider support',
    dependencies: [],
    optionalDependencies: {
      ioredis: '^5.0.0',
      '@upstash/redis': '^1.28.0'
    },
    providers: ['memory', 'redis', 'upstash']
  };
}

export default { generate, getInfo };
