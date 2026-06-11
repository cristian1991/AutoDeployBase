/**
 * GitHub Actions CI/CD Plugin Generator
 *
 * This generator uses file-based templates for CI/CD workflows.
 *
 * Structure:
 *   github-actions/
 *   ├── manifest.json
 *   ├── generator.js           # This file (orchestrator)
 *   └── templates/
 *       └── .github/
 *           ├── workflows/
 *           │   ├── ci.yml
 *           │   ├── deploy-vercel.yml
 *           │   ├── deploy-docker.yml
 *           │   └── release.yml
 *           ├── dependabot.yml
 *           └── pull_request_template.md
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
const PLUGIN_NAME = 'deploy-github-actions';
const PLUGIN_VERSION = '1.0.0';

/**
 * Generate GitHub Actions CI/CD files in the target project
 */
export async function generate(config, context) {
  const { projectPath, projectName } = context;
  const { framework = 'next', database, deployment } = config;
  const allFiles = [];
  const warnings = [];

  console.log('Generating GitHub Actions CI/CD...');

  const templatesDir = path.join(__dirname, 'templates');
  const deployTarget = deployment?.target || 'vercel';
  const serviceName = (projectName || 'app').toLowerCase().replace(/[^a-z0-9]/g, '-');

  // Create .github directory structure
  await fs.mkdir(path.join(projectPath, '.github', 'workflows'), { recursive: true });

  // Step 1: Generate CI workflow
  let ciContent = await fs.readFile(
    path.join(templatesDir, '.github', 'workflows', 'ci.yml'),
    'utf-8'
  );
  ciContent = replacePlaceholders(ciContent, { framework, database, projectName });
  await fs.writeFile(path.join(projectPath, '.github', 'workflows', 'ci.yml'), ciContent);
  allFiles.push('.github/workflows/ci.yml');

  // Step 2: Generate deploy workflow based on target
  const deployFile = deployTarget === 'docker' ? 'deploy-docker.yml' : 'deploy-vercel.yml';
  let deployContent = await fs.readFile(
    path.join(templatesDir, '.github', 'workflows', deployFile),
    'utf-8'
  );
  deployContent = deployContent.replace(/\{\{SERVICE_NAME\}\}/g, serviceName);
  await fs.writeFile(path.join(projectPath, '.github', 'workflows', 'deploy.yml'), deployContent);
  allFiles.push('.github/workflows/deploy.yml');

  // Step 3: Generate release workflow
  const releaseContent = await fs.readFile(
    path.join(templatesDir, '.github', 'workflows', 'release.yml'),
    'utf-8'
  );
  await fs.writeFile(path.join(projectPath, '.github', 'workflows', 'release.yml'), releaseContent);
  allFiles.push('.github/workflows/release.yml');

  // Step 4: Generate dependabot config
  const dependabotContent = await fs.readFile(
    path.join(templatesDir, '.github', 'dependabot.yml'),
    'utf-8'
  );
  await fs.writeFile(path.join(projectPath, '.github', 'dependabot.yml'), dependabotContent);
  allFiles.push('.github/dependabot.yml');

  // Step 5: Generate PR template
  const prTemplateContent = await fs.readFile(
    path.join(templatesDir, '.github', 'pull_request_template.md'),
    'utf-8'
  );
  await fs.writeFile(
    path.join(projectPath, '.github', 'pull_request_template.md'),
    prTemplateContent
  );
  allFiles.push('.github/pull_request_template.md');

  // Step 6: Track installed plugin
  await sdk.trackInstalledPlugin({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    version: PLUGIN_VERSION,
    files: allFiles,
    config: { framework, database, deployTarget }
  });

  console.log(`GitHub Actions CI/CD generated: ${allFiles.length} files`);

  return {
    success: true,
    files: allFiles,
    warnings,
    instructions: [
      'Set required secrets in GitHub repository settings:',
      deployTarget === 'vercel'
        ? '  - VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID'
        : '  - DEPLOY_HOST, DEPLOY_USER, DEPLOY_KEY',
      '  - CODECOV_TOKEN (optional, for coverage)',
      'Workflows will run automatically on push/PR'
    ]
  };
}

/**
 * Replace template placeholders with actual values
 */
function replacePlaceholders(content, { framework, database, projectName }) {
  const buildOutput =
    framework === 'next'
      ? '.next/'
      : framework === 'nuxt'
        ? '.output/'
        : framework === 'sveltekit'
          ? '.svelte-kit/'
          : 'dist/';

  // Database service configuration
  let databaseService = '';
  let databaseEnv = '';
  let databaseMigration = '';

  if (database === 'postgresql') {
    databaseService = readTemplate('extracted', 'postgresDatabaseService.tpl');
    databaseEnv = 'DATABASE_URL: postgres://test:test@localhost:5432/test';
    databaseMigration = readTemplate('extracted', 'postgresDatabaseMigration.tpl');
  } else if (database === 'mongodb') {
    databaseService = readTemplate('extracted', 'mongodbDatabaseService.tpl');
    databaseEnv = 'DATABASE_URL: mongodb://localhost:27017/test';
    databaseMigration = readTemplate('extracted', 'mongodbDatabaseMigration.tpl');
  }

  return content
    .replace(/\{\{DATABASE_SERVICE\}\}/g, databaseService)
    .replace(/\{\{DATABASE_ENV\}\}/g, databaseEnv)
    .replace(/\{\{DATABASE_MIGRATION\}\}/g, databaseMigration)
    .replace(/\{\{BUILD_OUTPUT\}\}/g, buildOutput)
    .replace(/\{\{PROJECT_NAME\}\}/g, projectName || 'MyApp');
}

export function getInfo() {
  return {
    name: PLUGIN_NAME,
    version: PLUGIN_VERSION,
    description: 'GitHub Actions CI/CD with lint, test, build, and deploy workflows',
    features: [
      'CI workflow with lint, typecheck, test',
      'Deploy to Vercel or Docker',
      'Automated releases with changelog',
      'Dependabot for dependency updates',
      'PR template'
    ]
  };
}

export default { generate, getInfo };
