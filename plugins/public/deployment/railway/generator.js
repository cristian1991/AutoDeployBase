const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
/**
 * Railway Deployment Generator
 *
 * Generates Railway configuration files for deployment.
 * Supports databases, cron jobs, and multi-service projects.
 */

const PLUGIN_NAME = 'deploy-railway';
const PLUGIN_VERSION = '1.0.0';

/**
 * Generate Railway deployment files
 *
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @returns {Array<{path: string, content: string}>}
 */
export async function generate(config, context) {
  const files = [];
  const framework = config.framework || context?.framework || 'next';
  const projectName = config.name || context?.projectName || 'my-app';

  // Generate railway.json
  files.push(generateRailwayConfig(framework, projectName, config));

  // Generate Procfile (for custom start commands)
  files.push(generateProcfile(framework));

  // Generate nixpacks.toml (for build customization)
  files.push(generateNixpacksConfig(framework));

  // Generate documentation
  files.push(generateDocs(framework));

  return files;
}

function resolvePackageManager(config, context) {
  return config.packageManager || context?.packageManager || 'bun';
}

function runScript(command, packageManager) {
  return packageManager === 'bun' ? `bun run ${command}` : `npm run ${command}`;
}

function installCommand(packageManager) {
  return packageManager === 'bun' ? 'bun install --frozen-lockfile' : 'npm ci';
}

function execCommand(bin, packageManager, args) {
  return packageManager === 'bun' ? `bunx ${bin} ${args}`.trim() : `npx ${bin} ${args}`.trim();
}

function generateRailwayConfig(framework, projectName, config) {
  const packageManager = resolvePackageManager(config, { framework, projectName });
  const railwayConfig = {
    $schema: 'https://railway.app/railway.schema.json',
    build: {
      builder: 'NIXPACKS',
      buildCommand: getBuildCommand(framework, packageManager)
    },
    deploy: {
      startCommand: getStartCommand(framework, packageManager),
      healthcheckPath: '/api/health',
      healthcheckTimeout: 100,
      restartPolicyType: 'ON_FAILURE',
      restartPolicyMaxRetries: 10
    }
  };

  // Add cron job if configured
  if (config.cron) {
    railwayConfig.deploy.cronSchedule = config.cron;
  }

  return {
    path: 'railway.json',
    content: JSON.stringify(railwayConfig, null, 2)
  };
}

function getBuildCommand(framework, packageManager = 'bun') {
  const buildCommands = {
    next: runScript('build', packageManager),
    nuxt: runScript('build', packageManager),
    sveltekit: runScript('build', packageManager),
    react: runScript('build', packageManager),
    remix: runScript('build', packageManager),
    astro: runScript('build', packageManager),
    hono: runScript('build', packageManager),
    express: runScript('build', packageManager)
  };
  return buildCommands[framework] || runScript('build', packageManager);
}

function getStartCommand(framework, packageManager = 'bun') {
  const startCommands = {
    next: packageManager === 'bun' ? 'bun run start' : 'npm start',
    nuxt: 'node .output/server/index.mjs',
    sveltekit: 'node build',
    react: execCommand('serve', packageManager, '-s dist -l $PORT'),
    remix: packageManager === 'bun' ? 'bun run start' : 'npm start',
    astro: 'node ./dist/server/entry.mjs',
    hono: packageManager === 'bun' ? 'bun run start' : 'npm start',
    express: packageManager === 'bun' ? 'bun run start' : 'npm start'
  };
  return startCommands[framework] || (packageManager === 'bun' ? 'bun run start' : 'npm start');
}

function generateProcfile(framework) {
  const webCommands = {
    next: 'bun run start',
    nuxt: 'node .output/server/index.mjs',
    sveltekit: 'node build',
    react: 'npx serve -s dist -l $PORT',
    remix: 'bun run start',
    astro: 'node ./dist/server/entry.mjs',
    hono: 'bun run start',
    express: 'bun run start'
  };

  return {
    path: 'Procfile',
    content: readTemplate('extracted', 'generateProcfile.tpl')
  };
}

function generateNixpacksConfig(framework) {
  const packageManager = 'bun';
  let config = `# Nixpacks Configuration
# https://nixpacks.com/docs/configuration/file

[phases.setup]
nixPkgs = ["nodejs-20_x"]

[phases.install]
cmds = ["${installCommand(packageManager)}"]

[phases.build]
cmds = ["${getBuildCommand(framework, packageManager)}"]

`;

  // Framework-specific configurations
  if (framework === 'next') {
    config += `# Next.js specific
[variables]
NEXT_TELEMETRY_DISABLED = "1"
`;
  } else if (framework === 'nuxt') {
    config += `# Nuxt specific
[variables]
NITRO_PRESET = "node-server"
`;
  }

  config += `
# Start command
[start]
cmd = "${getStartCommand(framework, packageManager)}"
`;

  return {
    path: 'nixpacks.toml',
    content: config
  };
}

function generateDocs(framework) {
  return {
    path: 'docs/deployment-railway.md',
    content: readTemplate('extracted', 'generateDocs.tpl')
  };
}

/**
 * Get plugin information
 */
export function getInfo() {
  return {
    name: PLUGIN_NAME,
    version: PLUGIN_VERSION,
    description: 'Railway deployment configuration',
    compatibleWith: ['next', 'nuxt', 'sveltekit', 'react', 'remix', 'astro', 'hono', 'express']
  };
}

export default { generate, getInfo };
