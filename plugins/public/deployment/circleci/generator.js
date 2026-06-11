/**
 * CircleCI Plugin Generator
 *
 * This generator uses file-based templates for CI/CD pipelines.
 *
 * Structure:
 *   circleci/
 *   ├── manifest.json
 *   ├── generator.js           # This file (orchestrator)
 *   └── templates/
 *       └── .circleci/
 *           └── config.yml
 */

import path from 'path';
import fs from 'fs/promises';
import fsSync from 'fs';
import { fileURLToPath } from 'url';
import sdk from '../../../../core/plugin-sdk.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fsSync.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

// Plugin metadata
const PLUGIN_NAME = 'deploy-circleci';
const PLUGIN_VERSION = '1.0.0';

/**
 * Generate CircleCI CI/CD files in the target project
 */
export async function generate(config, context) {
  const { projectPath, projectName } = context;
  const { framework = 'next', database, deployment } = config;
  const allFiles = [];
  const warnings = [];

  console.log('Generating CircleCI CI/CD...');

  const templatesDir = path.join(__dirname, 'templates');

  // Create .circleci directory
  await fs.mkdir(path.join(projectPath, '.circleci'), { recursive: true });

  // Step 1: Generate main config.yml
  let configContent = await fs.readFile(
    path.join(templatesDir, '.circleci', 'config.yml'),
    'utf-8'
  );
  configContent = replacePlaceholders(configContent, { framework, database, projectName });
  await fs.writeFile(path.join(projectPath, '.circleci', 'config.yml'), configContent);
  allFiles.push('.circleci/config.yml');

  // Step 2: Track installed plugin
  await sdk.trackInstalledPlugin({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    version: PLUGIN_VERSION,
    files: allFiles,
    config: { framework, database }
  });

  console.log(`CircleCI CI/CD generated: ${allFiles.length} files`);

  return {
    success: true,
    files: allFiles,
    warnings,
    instructions: [
      'Set required environment variables in CircleCI project settings:',
      '  - VERCEL_TOKEN (for Vercel deployment)',
      '  - Create "production" and "staging" contexts',
      'Connect your repository to CircleCI to start the pipeline'
    ]
  };
}

/**
 * Replace template placeholders with actual values
 */
function replacePlaceholders(content, { framework, database, projectName }) {
  const buildOutput =
    framework === 'next'
      ? '.next'
      : framework === 'nuxt'
        ? '.output'
        : framework === 'sveltekit'
          ? '.svelte-kit'
          : 'dist';

  // Database configuration
  let databaseImage = '';
  let databaseEnv = '';
  let waitForDatabase = '';
  let needsDatabase = 'false';

  if (database === 'postgresql') {
    databaseImage = readTemplate('extracted', 'postgresDatabaseImage.tpl').trim();
    databaseEnv = 'DATABASE_URL: postgres://test:test@localhost:5432/test';
    waitForDatabase = readTemplate('extracted', 'postgresWaitForDatabase.tpl').trim();
    needsDatabase = 'true';
  } else if (database === 'mongodb') {
    databaseImage = '- image: mongo:7';
    databaseEnv = 'DATABASE_URL: mongodb://localhost:27017/test';
    waitForDatabase = readTemplate('extracted', 'mongodbWaitForDatabase.tpl').trim();
    needsDatabase = 'true';
  }

  return content
    .replace(/\{\{DATABASE_IMAGE\}\}/g, databaseImage)
    .replace(/\{\{DATABASE_ENV\}\}/g, databaseEnv)
    .replace(/\{\{WAIT_FOR_DATABASE\}\}/g, waitForDatabase)
    .replace(/\{\{NEEDS_DATABASE\}\}/g, needsDatabase)
    .replace(/\{\{BUILD_OUTPUT\}\}/g, buildOutput)
    .replace(/\{\{PROJECT_NAME\}\}/g, projectName || 'MyApp');
}

export function getInfo() {
  return {
    name: PLUGIN_NAME,
    version: PLUGIN_VERSION,
    description: 'CircleCI CI/CD with orbs and comprehensive workflows',
    features: [
      'CircleCI orbs for Node.js, Docker, Slack',
      'Database services (PostgreSQL, MongoDB)',
      'Build artifacts and caching',
      'Manual production deployment approval',
      'Nightly builds'
    ]
  };
}

export default { generate, getInfo };
