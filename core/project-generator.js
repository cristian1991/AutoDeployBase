/**
 * Project Generator
 *
 * Core generation engine that produces idempotent output from configuration.
 *
 * Principles:
 * 1. Same config = same output (idempotent)
 * 2. No license checks in generated code
 * 3. Entitlements gate what's generated, not behavior
 * 4. Premium plugins must be cached before generation
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { resolvePluginsForGeneration } from './plugin-loader.js';
import { entitlements } from './entitlements.js';
import { getPluginCachePath } from './plugin-downloader.js';
import { integratePlugins } from './plugin-integrator.js';
import { loadContractEnforcement, enforcePluginContracts } from './plugin-contract-enforcer.js';

/**
 * Generation error
 */
class GenerationError extends Error {
  constructor(message, code, details = {}) {
    super(message);
    this.name = 'GenerationError';
    this.code = code;
    this.details = details;
  }
}

/**
 * Generate a project from configuration
 *
 * @param {Object} config - Project configuration (autodeploy.config.json content)
 * @param {Object} options - Generation options
 * @param {string} options.outputDir - Output directory
 * @param {boolean} options.dryRun - If true, don't write files
 * @param {boolean} options.returnFiles - If true, return file contents (for preview)
 * @param {Function} options.onProgress - Progress callback
 * @returns {Promise<Object>} Generation result
 */
export async function generateProject(config, options = {}) {
  const {
    outputDir = process.cwd(),
    dryRun = false,
    returnFiles = false,
    onProgress = () => {}
  } = options;

  const result = {
    success: false,
    filesWritten: [],
    filesSkipped: [],
    files: [], // Full file objects with content (when returnFiles is true)
    errors: [],
    config: null,
    checksum: null
  };

  try {
    // Step 1: Validate configuration
    onProgress({ step: 'validate', message: 'Validating configuration...' });
    validateConfig(config);

    // Step 2: Initialize entitlements
    onProgress({ step: 'entitlements', message: 'Checking entitlements...' });
    await entitlements.initialize(process.env.AUTODEPLOYBASE_LICENSE);

    // Step 3: Resolve plugins (checks entitlements and cache)
    onProgress({ step: 'resolve', message: 'Resolving plugins...' });
    const allPlugins = collectPluginsFromConfig(config);
    const resolution = await resolvePluginsForGeneration(
      allPlugins,
      entitlements,
      { allowAutoDownload: false }
    );

    if (!resolution.success) {
      // Build helpful error message
      const deniedList = resolution.denied.map(d => `  - ${d.name}: ${d.reason}`).join('\n');
      throw new GenerationError(
        `Cannot generate project. Some plugins are not available:\n${deniedList}`,
        'PLUGIN_RESOLUTION_FAILED',
        { denied: resolution.denied, errors: resolution.errors }
      );
    }

    // Step 4: Load all plugin generators
    onProgress({ step: 'load', message: 'Loading plugin generators...' });
    const generators = await loadGenerators(resolution.resolved, config);

    // Step 5: Collect all files to generate
    onProgress({ step: 'collect', message: 'Collecting files to generate...' });
    const files = await collectFilesToGenerate(generators, config, resolution.resolved, outputDir);

    // Step 6: Generate SDK integration files (providers, CSS, Prisma, admin)
    onProgress({ step: 'integration', message: 'Generating SDK integration files...' });
    const integrationFiles = integratePlugins(outputDir, config, resolution.resolved);

    // Merge integration files into the file map
    if (integrationFiles) {
      for (const file of integrationFiles) {
        if (file) {
          const existingIndex = files.findIndex(f => f.path === file.path);
          if (existingIndex >= 0) {
            files[existingIndex] = file; // Replace existing
          } else {
            files.push(file); // Add new
          }
        }
      }
    }

    // Step 7: Write files (or dry-run)
    onProgress({ step: 'write', message: `Writing ${files.length} files...` });

    // If returnFiles is requested, store all files with content for preview
    if (returnFiles) {
      result.files = files.map(f => ({ path: f.path, content: f.content }));
    }

    for (const file of files) {
      const fullPath = path.join(outputDir, file.path);

      if (dryRun) {
        result.filesWritten.push({ path: file.path, dryRun: true });
        continue;
      }

      // Ensure directory exists
      const dir = path.dirname(fullPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      // Check if file exists and is different
      if (fs.existsSync(fullPath)) {
        const existing = fs.readFileSync(fullPath, 'utf-8');
        if (existing === file.content) {
          result.filesSkipped.push({ path: file.path, reason: 'unchanged' });
          continue;
        }
      }

      // Write file
      fs.writeFileSync(fullPath, file.content);
      result.filesWritten.push({ path: file.path });
    }

    // Step 7: Update config with metadata
    const updatedConfig = {
      ...config,
      meta: {
        generatedAt: new Date().toISOString(),
        generatorVersion: '1.0.0',
        checksum: calculateConfigChecksum(config)
      }
    };

    // Write updated config
    if (!dryRun) {
      const configPath = path.join(outputDir, 'autodeploy.config.json');
      fs.writeFileSync(configPath, JSON.stringify(updatedConfig, null, 2));
      result.filesWritten.push({ path: 'autodeploy.config.json' });
    }

    result.success = true;
    result.config = updatedConfig;
    result.checksum = updatedConfig.meta.checksum;

    onProgress({ step: 'complete', message: 'Generation complete!' });

  } catch (error) {
    if (!dryRun && error.code === 'CONTRACT_ENFORCEMENT_FAILED') {
      writeContractEnforcementReport(outputDir, error.details?.violations || []);
    }

    result.success = false;
    result.errors.push({
      code: error.code || 'UNKNOWN',
      message: error.message,
      details: error.details
    });
  }

  return result;
}

function writeContractEnforcementReport(outputDir, violations) {
  const reportDir = path.join(outputDir, '.adb', 'import');
  if (!fs.existsSync(reportDir)) {
    fs.mkdirSync(reportDir, { recursive: true });
  }

  const report = {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    status: 'failed',
    code: 'CONTRACT_ENFORCEMENT_FAILED',
    violations,
    guidance: [
      'Ensure plugin route declarations include all generated API route paths with valid guards.',
      'Ensure render declarations include all generated renderable components with mode auto/ssr/csr.',
      'Re-run phase-3 apply and update declarations before regenerating.'
    ]
  };

  const reportPath = path.join(reportDir, 'contract-enforcement.report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
}

/**
 * Validate project configuration
 */
function validateConfig(config) {
  if (!config.name) {
    throw new GenerationError('Missing required field: name', 'INVALID_CONFIG');
  }

  if (!config.framework) {
    throw new GenerationError('Missing required field: framework', 'INVALID_CONFIG');
  }

  // Validate name format
  if (!/^[a-z0-9-]+$/.test(config.name)) {
    throw new GenerationError(
      'Project name must be lowercase alphanumeric with hyphens only',
      'INVALID_CONFIG'
    );
  }
}

/**
 * Collect all plugin names from configuration
 */
function collectPluginsFromConfig(config) {
  const plugins = new Set();

  // Core plugins are ALWAYS included (admin-dashboard, etc.)
  plugins.add('admin-dashboard');

  // Framework plugin
  plugins.add(`framework-${config.framework}`);

  // Database plugin
  if (config.database && config.database !== 'none') {
    plugins.add(`database-${config.database}`);
  }

  // Public plugins
  if (config.plugins?.public) {
    config.plugins.public.forEach(p => plugins.add(p));
  }

  // Premium plugins
  if (config.plugins?.premium) {
    config.plugins.premium.forEach(p => plugins.add(p));
  }

  // Community plugins
  if (config.plugins?.community) {
    config.plugins.community.forEach(p => plugins.add(p));
  }

  // Core plugins from config (in case user specifies additional)
  if (config.plugins?.core) {
    config.plugins.core.forEach(p => plugins.add(p));
  }

  // Deployment plugin
  if (config.deployment?.target && config.deployment.target !== 'none') {
    plugins.add(`deploy-${config.deployment.target}`);
  }

  // CI plugin
  if (config.deployment?.ci && config.deployment.ci !== 'none') {
    plugins.add(`ci-${config.deployment.ci}`);
  }

  return Array.from(plugins);
}

/**
 * Load generators for resolved plugins
 */
async function loadGenerators(resolvedPlugins, _config) {
  const generators = [];

  for (const plugin of resolvedPlugins) {
    try {
      // For premium plugins, load from cache
      let generatorPath;

      if (plugin.tier === 'premium') {
        const cachePath = getPluginCachePath(plugin.name);
        generatorPath = path.join(cachePath, plugin.generator || 'generator.js');
      } else {
        generatorPath = path.join(plugin.path, plugin.generator || 'generator.js');
      }

      if (fs.existsSync(generatorPath)) {
        // Convert to file:// URL for cross-platform ESM import compatibility
        const fileUrl = new URL(`file:///${generatorPath.replace(/\\/g, '/')}`).href;
        const module = await import(fileUrl);
        generators.push({
          plugin,
          generate: module.generate || module.default?.generate || module.default
        });
      }
    } catch (error) {
      console.warn(`Failed to load generator for ${plugin.name}:`, error.message);
    }
  }

  return generators;
}

/**
 * Collect all files to generate from all plugins
 */
async function collectFilesToGenerate(generators, config, resolvedPlugins, outputDir) {
  const fileMap = new Map(); // Track files by path to handle conflicts
  const contractEnforcement = loadContractEnforcement(outputDir);

  // Generate base files first (without package.json, that's handled specially)
  const baseFiles = generateBaseFiles(config);
  for (const file of baseFiles) {
    if (file.path !== 'package.json') {
      fileMap.set(file.path, file);
    }
  }

  // Run each plugin generator
  for (const { plugin, generate } of generators) {
    if (typeof generate !== 'function') continue;

    try {
      const pluginFiles = await generate(config, {
        projectName: config.name,
        projectPath: outputDir,
        pluginPath: plugin.path, // Pass plugin path for template resolution
        framework: config.framework,
        database: config.database || 'postgresql',
        features: config.features || {},
        entities: config.entities || []
      });

      if (Array.isArray(pluginFiles)) {
        enforcePluginContracts({
          pluginName: plugin.name,
          pluginFiles,
          enforcement: contractEnforcement
        });

        for (const file of pluginFiles) {
          // Skip package.json from plugins - we merge dependencies separately
          if (file.path === 'package.json') continue;
          // Later plugins can override earlier ones
          fileMap.set(file.path, file);
        }
      }
    } catch (error) {
      console.warn(`Generator error in ${plugin.name}:`, error.message);
    }
  }

  // Generate merged package.json with all plugin dependencies
  const packageJson = generateMergedPackageJson(config, resolvedPlugins);
  fileMap.set('package.json', packageJson);

  return Array.from(fileMap.values());
}

/**
 * Generate merged package.json with dependencies from all plugins
 */
function generateMergedPackageJson(config, resolvedPlugins) {
  const dependencies = {};
  const devDependencies = {};
  const scripts = {
    dev: 'next dev',
    build: 'next build',
    start: 'next start',
    lint: 'next lint'
  };

  // Merge dependencies from all plugins
  for (const plugin of resolvedPlugins) {
    if (plugin.dependencies) {
      Object.assign(dependencies, plugin.dependencies);
    }
    if (plugin.devDependencies) {
      Object.assign(devDependencies, plugin.devDependencies);
    }
    if (plugin.scripts) {
      Object.assign(scripts, plugin.scripts);
    }
  }

  const packageJson = {
    name: config.name,
    version: config.version || '0.1.0',
    private: true,
    type: 'module',
    packageManager: 'bun@1.2.23',
    engines: {
      bun: '>=1.2.0',
      node: '>=20'
    },
    scripts,
    dependencies,
    devDependencies,
    prisma: {
      seed: 'ts-node --compiler-options {"module":"CommonJS"} prisma/seed.ts'
    }
  };

  return {
    path: 'package.json',
    content: JSON.stringify(packageJson, null, 2)
  };
}

/**
 * Generate base project files
 */
function generateBaseFiles(config) {
  const files = [];

  // package.json
  files.push({
    path: 'package.json',
    content: JSON.stringify({
      name: config.name,
      version: config.version || '0.1.0',
      private: true,
      type: 'module',
      packageManager: 'bun@1.2.23',
      engines: {
        bun: '>=1.2.0',
        node: '>=20'
      },
      scripts: {
        dev: 'next dev',
        build: 'next build',
        start: 'next start',
        lint: 'next lint'
      },
      dependencies: {},
      devDependencies: {}
    }, null, 2)
  });

  // .gitignore
  files.push({
    path: '.gitignore',
    content: `# Dependencies
node_modules/
.pnp
.pnp.js

# Build
.next/
out/
build/
dist/

# Environment
.env
.env.local
.env.*.local

# IDE
.idea/
.vscode/
*.swp
*.swo

# OS
.DS_Store
Thumbs.db

# Debug
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# TypeScript
*.tsbuildinfo
next-env.d.ts
`
  });

  // .env.example
  files.push({
    path: '.env.example',
    content: `# Database
DATABASE_URL="postgresql://user:password@localhost:5432/${config.name}"

# Authentication
JWT_SECRET="your-secret-key-here"
NEXTAUTH_SECRET="your-nextauth-secret"
NEXTAUTH_URL="http://localhost:3000"

# Add your environment variables here
`
  });

  // README.md
  files.push({
    path: 'README.md',
    content: `# ${config.name}

Generated with [AutoDeployBase](https://autodeploybase.dev)

## Getting Started

\`\`\`bash
# Install dependencies
bun install

# Set up environment
cp .env.example .env
# Edit .env with your values

# Run database migrations
bunx prisma migrate dev

# Start development server
bun run dev
\`\`\`

## Configuration

This project was generated with:
- Framework: ${config.framework}
- Database: ${config.database || 'postgresql'}
- Archetype: ${config.archetype || 'blank'}

See \`autodeploy.config.json\` for full configuration.

## Regenerating

To update this project with new plugins or configuration:

\`\`\`bash
autodeploybase regenerate --add <plugin-name>
autodeploybase regenerate --remove <plugin-name>
\`\`\`
`
  });

  return files;
}

/**
 * Calculate checksum of configuration for idempotency verification
 */
function calculateConfigChecksum(config) {
  // Remove meta field for checksum calculation
  const { meta: _meta, ...configWithoutMeta } = config;
  const normalized = JSON.stringify(configWithoutMeta, Object.keys(configWithoutMeta).sort());
  return crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 16);
}

/**
 * Read project configuration from directory
 */
export function readProjectConfig(projectDir) {
  const configPath = path.join(projectDir, 'autodeploy.config.json');

  if (!fs.existsSync(configPath)) {
    return null;
  }

  try {
    return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  } catch (error) {
    throw new GenerationError(
      `Failed to read config: ${error.message}`,
      'CONFIG_READ_ERROR'
    );
  }
}

/**
 * Apply modifications to existing config
 */
export function applyConfigModifications(config, modifications) {
  const updated = { ...config };

  // Handle --add
  if (modifications.add && modifications.add.length > 0) {
    // Determine if plugins are public or premium
    for (const pluginName of modifications.add) {
      // Check if it's a premium plugin
      const isPremium = entitlements.hasPlugin(pluginName);

      if (isPremium) {
        updated.plugins = updated.plugins || {};
        updated.plugins.premium = updated.plugins.premium || [];
        if (!updated.plugins.premium.includes(pluginName)) {
          updated.plugins.premium.push(pluginName);
        }
      } else {
        updated.plugins = updated.plugins || {};
        updated.plugins.public = updated.plugins.public || [];
        if (!updated.plugins.public.includes(pluginName)) {
          updated.plugins.public.push(pluginName);
        }
      }
    }
  }

  // Handle --remove
  if (modifications.remove && modifications.remove.length > 0) {
    for (const pluginName of modifications.remove) {
      if (updated.plugins?.public) {
        updated.plugins.public = updated.plugins.public.filter(p => p !== pluginName);
      }
      if (updated.plugins?.premium) {
        updated.plugins.premium = updated.plugins.premium.filter(p => p !== pluginName);
      }
    }
  }

  // Handle other modifications
  if (modifications.framework) {
    updated.framework = modifications.framework;
  }

  if (modifications.database) {
    updated.database = modifications.database;
  }

  if (modifications.archetype) {
    updated.archetype = modifications.archetype;
  }

  return updated;
}

/**
 * Check if regeneration would produce different output
 */
export function wouldChangeOutput(config) {
  const currentChecksum = calculateConfigChecksum(config);
  return config.meta?.checksum !== currentChecksum;
}

export {
  GenerationError,
  calculateConfigChecksum
};

export default {
  generateProject,
  readProjectConfig,
  applyConfigModifications,
  wouldChangeOutput
};
