/**
 * Vercel Deployment Plugin Generator
 *
 * This generator uses file-based templates with framework-specific configurations.
 *
 * Structure:
 *   vercel/
 *   ├── manifest.json
 *   ├── generator.js           # This file (orchestrator)
 *   └── templates/
 *       ├── configs/
 *       │   ├── vercel.next.json
 *       │   ├── vercel.nuxt.json
 *       │   ├── vercel.sveltekit.json
 *       │   └── vercel.react.json
 *       ├── .vercelignore
 *       └── docs/
 *           └── deployment-vercel.md
 */

import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import sdk from '../../../../core/plugin-sdk.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Plugin metadata
const PLUGIN_NAME = 'deploy-vercel';
const PLUGIN_VERSION = '1.0.0';

// Supported frameworks
const SUPPORTED_FRAMEWORKS = ['next', 'nuxt', 'sveltekit', 'react', 'astro'];

/**
 * Generate Vercel deployment files in the target project
 *
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @returns {Promise<Object>} Generation result
 */
export async function generate(config, context) {
  const { projectPath, projectName } = context;
  const { framework = 'next', features = {} } = config;
  const allFiles = [];
  const warnings = [];

  console.log(`Generating Vercel deployment for ${framework}...`);

  const templatesDir = path.join(__dirname, 'templates');

  // Step 1: Copy framework-specific vercel.json
  const frameworkKey = SUPPORTED_FRAMEWORKS.includes(framework) ? framework : 'next';
  const configSrc = path.join(templatesDir, 'configs', `vercel.${frameworkKey}.json`);

  try {
    let configContent = await fs.readFile(configSrc, 'utf-8');
    const vercelConfig = JSON.parse(configContent);

    // Add cron jobs if configured
    if (features.cron) {
      vercelConfig.crons = [
        {
          path: '/api/cron/daily',
          schedule: '0 0 * * *'
        }
      ];
    }

    await fs.writeFile(
      path.join(projectPath, 'vercel.json'),
      JSON.stringify(vercelConfig, null, 2)
    );
    allFiles.push('vercel.json');
  } catch (error) {
    // Fallback to minimal config
    const minimalConfig = {
      $schema: 'https://openapi.vercel.sh/vercel.json',
      buildCommand: 'bun run build',
      installCommand: 'bun install --frozen-lockfile'
    };
    await fs.writeFile(
      path.join(projectPath, 'vercel.json'),
      JSON.stringify(minimalConfig, null, 2)
    );
    allFiles.push('vercel.json');
    warnings.push(`Using minimal Vercel config for framework: ${framework}`);
  }

  // Step 2: Copy .vercelignore
  const ignoreSrc = path.join(templatesDir, '.vercelignore');
  const ignoreContent = await fs.readFile(ignoreSrc, 'utf-8');
  await fs.writeFile(path.join(projectPath, '.vercelignore'), ignoreContent);
  allFiles.push('.vercelignore');

  // Step 3: Generate deployment documentation
  const docsDir = path.join(projectPath, 'docs');
  await fs.mkdir(docsDir, { recursive: true });

  const docsSrc = path.join(templatesDir, 'docs', 'deployment-vercel.md');
  let docsContent = await fs.readFile(docsSrc, 'utf-8');
  docsContent = docsContent.replace(/\{\{PROJECT_NAME\}\}/g, projectName || 'MyApp');
  await fs.writeFile(path.join(docsDir, 'deployment-vercel.md'), docsContent);
  allFiles.push('docs/deployment-vercel.md');

  // Step 4: Track installed plugin
  await sdk.trackInstalledPlugin({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    version: PLUGIN_VERSION,
    files: allFiles,
    config: { framework }
  });

  console.log(`Vercel deployment generated: ${allFiles.length} files`);

  return {
    success: true,
    files: allFiles,
    warnings,
    instructions: [
      'Install Vercel CLI: bun add -g vercel',
      'Deploy: vercel --prod',
      'Set environment variables in Vercel dashboard',
      'See docs/deployment-vercel.md for full guide'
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
    description: 'Vercel deployment with framework-optimized settings',
    supportedFrameworks: SUPPORTED_FRAMEWORKS,
    features: [
      'Framework-specific configurations',
      'Automatic preview deployments',
      'Serverless function support',
      'Edge function support',
      'Cron job configuration',
      'Custom domain support'
    ]
  };
}

export default { generate, getInfo };
