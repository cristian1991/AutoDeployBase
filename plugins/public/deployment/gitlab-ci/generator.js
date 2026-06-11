/**
 * GitLab CI/CD Plugin Generator
 *
 * This generator uses file-based templates for CI/CD pipelines.
 *
 * Structure:
 *   gitlab-ci/
 *   ├── manifest.json
 *   ├── generator.js           # This file (orchestrator)
 *   └── templates/
 *       ├── .gitlab-ci.yml
 *       └── .gitlab/
 *           ├── merge_request_templates/
 *           │   └── default.md
 *           └── issue_templates/
 *               ├── bug.md
 *               └── feature.md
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
const PLUGIN_NAME = 'deploy-gitlab-ci';
const PLUGIN_VERSION = '1.0.0';

/**
 * Generate GitLab CI/CD files in the target project
 */
export async function generate(config, context) {
  const { projectPath, projectName } = context;
  const { framework = 'next', database, deployment } = config;
  const allFiles = [];
  const warnings = [];

  console.log('Generating GitLab CI/CD...');

  const templatesDir = path.join(__dirname, 'templates');

  // Create .gitlab directory structure
  await fs.mkdir(path.join(projectPath, '.gitlab', 'merge_request_templates'), { recursive: true });
  await fs.mkdir(path.join(projectPath, '.gitlab', 'issue_templates'), { recursive: true });

  // Step 1: Generate main CI/CD pipeline
  let ciContent = await fs.readFile(path.join(templatesDir, '.gitlab-ci.yml'), 'utf-8');
  ciContent = replacePlaceholders(ciContent, { framework, database, projectName });
  await fs.writeFile(path.join(projectPath, '.gitlab-ci.yml'), ciContent);
  allFiles.push('.gitlab-ci.yml');

  // Step 2: Generate merge request template
  const mrTemplate = await fs.readFile(
    path.join(templatesDir, '.gitlab', 'merge_request_templates', 'default.md'),
    'utf-8'
  );
  await fs.writeFile(
    path.join(projectPath, '.gitlab', 'merge_request_templates', 'default.md'),
    mrTemplate
  );
  allFiles.push('.gitlab/merge_request_templates/default.md');

  // Step 3: Generate issue templates
  const bugTemplate = await fs.readFile(
    path.join(templatesDir, '.gitlab', 'issue_templates', 'bug.md'),
    'utf-8'
  );
  await fs.writeFile(path.join(projectPath, '.gitlab', 'issue_templates', 'bug.md'), bugTemplate);
  allFiles.push('.gitlab/issue_templates/bug.md');

  const featureTemplate = await fs.readFile(
    path.join(templatesDir, '.gitlab', 'issue_templates', 'feature.md'),
    'utf-8'
  );
  await fs.writeFile(
    path.join(projectPath, '.gitlab', 'issue_templates', 'feature.md'),
    featureTemplate
  );
  allFiles.push('.gitlab/issue_templates/feature.md');

  // Step 4: Track installed plugin
  await sdk.trackInstalledPlugin({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    version: PLUGIN_VERSION,
    files: allFiles,
    config: { framework, database }
  });

  console.log(`GitLab CI/CD generated: ${allFiles.length} files`);

  return {
    success: true,
    files: allFiles,
    warnings,
    instructions: [
      'Set required variables in GitLab CI/CD settings:',
      '  - VERCEL_TOKEN (for Vercel deployment)',
      '  - Or SSH_PRIVATE_KEY, DEPLOY_HOST, DEPLOY_USER (for Docker deployment)',
      'Pipeline will run automatically on push/MR'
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

  // Database service configuration
  let databaseService = '';
  let databaseMigration = '';

  if (database === 'postgresql') {
    databaseService = readTemplate('extracted', 'postgresDatabaseService.tpl');
    databaseMigration = 'npx prisma migrate deploy';
  } else if (database === 'mongodb') {
    databaseService = readTemplate('extracted', 'mongodbDatabaseService.tpl');
    databaseMigration = 'npx prisma migrate deploy';
  }

  return content
    .replace(/\{\{DATABASE_SERVICE\}\}/g, databaseService)
    .replace(/\{\{DATABASE_MIGRATION\}\}/g, databaseMigration)
    .replace(/\{\{BUILD_OUTPUT\}\}/g, buildOutput)
    .replace(/\{\{PROJECT_NAME\}\}/g, projectName || 'MyApp');
}

export function getInfo() {
  return {
    name: PLUGIN_NAME,
    version: PLUGIN_VERSION,
    description: 'GitLab CI/CD with comprehensive pipeline stages',
    features: [
      'Multi-stage pipeline (install, lint, test, build, deploy)',
      'Database services (PostgreSQL, MongoDB)',
      'Deploy to Vercel or Docker',
      'Coverage reports',
      'MR and issue templates'
    ]
  };
}

export default { generate, getInfo };
