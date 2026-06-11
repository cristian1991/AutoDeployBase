/**
 * Docker Deployment Plugin Generator
 *
 * This generator uses file-based templates with framework-specific Dockerfiles.
 * Templates are organized by framework for optimal Docker builds.
 *
 * Structure:
 *   docker/
 *   ├── manifest.json
 *   ├── generator.js           # This file (orchestrator)
 *   └── templates/
 *       ├── next/
 *       │   └── Dockerfile     # Next.js optimized Dockerfile
 *       ├── nuxt/
 *       │   └── Dockerfile     # Nuxt optimized Dockerfile
 *       ├── sveltekit/
 *       │   └── Dockerfile     # SvelteKit optimized Dockerfile
 *       ├── react/
 *       │   ├── Dockerfile     # React + nginx Dockerfile
 *       │   └── nginx.conf     # nginx configuration
 *       ├── common/
 *       │   ├── Dockerfile     # Generic fallback
 *       │   ├── Dockerfile.dev # Development Dockerfile
 *       │   ├── .dockerignore
 *       │   ├── docker-compose.yml.template
 *       │   └── docker-compose.prod.yml.template
 *       └── docs/
 *           └── deployment-docker.md
 */

import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import sdk from '../../../../core/plugin-sdk.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Plugin metadata
const PLUGIN_NAME = 'deploy-docker';
const PLUGIN_VERSION = '1.0.0';

// Supported frameworks
const SUPPORTED_FRAMEWORKS = ['next', 'nuxt', 'sveltekit', 'react', 'astro'];

/**
 * Generate Docker deployment files in the target project
 *
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @returns {Promise<Object>} Generation result
 */
export async function generate(config, context) {
  const { projectPath, projectName } = context;
  const { framework = 'next', database } = config;
  const allFiles = [];
  const warnings = [];

  console.log(`Generating Docker deployment for ${framework}...`);

  const serviceName = (projectName || 'app').toLowerCase().replace(/[^a-z0-9]/g, '-');
  const templatesDir = path.join(__dirname, 'templates');

  // Step 1: Copy framework-specific Dockerfile
  const frameworkDir = SUPPORTED_FRAMEWORKS.includes(framework) ? framework : 'common';
  const dockerfileSrc = path.join(templatesDir, frameworkDir, 'Dockerfile');
  const dockerfileDest = path.join(projectPath, 'Dockerfile');

  try {
    const dockerfileContent = await fs.readFile(dockerfileSrc, 'utf-8');
    await fs.writeFile(dockerfileDest, dockerfileContent);
    allFiles.push('Dockerfile');
  } catch (error) {
    // Fallback to common Dockerfile
    const fallbackSrc = path.join(templatesDir, 'common', 'Dockerfile');
    const fallbackContent = await fs.readFile(fallbackSrc, 'utf-8');
    await fs.writeFile(dockerfileDest, fallbackContent);
    allFiles.push('Dockerfile');
    warnings.push(`Using generic Dockerfile for framework: ${framework}`);
  }

  // Step 2: Copy development Dockerfile
  const devDockerfileSrc = path.join(templatesDir, 'common', 'Dockerfile.dev');
  const devDockerfileDest = path.join(projectPath, 'Dockerfile.dev');
  const devContent = await fs.readFile(devDockerfileSrc, 'utf-8');
  await fs.writeFile(devDockerfileDest, devContent);
  allFiles.push('Dockerfile.dev');

  // Step 3: Copy .dockerignore
  const dockerignoreSrc = path.join(templatesDir, 'common', '.dockerignore');
  const dockerignoreDest = path.join(projectPath, '.dockerignore');
  const ignoreContent = await fs.readFile(dockerignoreSrc, 'utf-8');
  await fs.writeFile(dockerignoreDest, ignoreContent);
  allFiles.push('.dockerignore');

  // Step 4: Copy nginx.conf for React projects
  if (framework === 'react') {
    const nginxSrc = path.join(templatesDir, 'react', 'nginx.conf');
    const nginxDest = path.join(projectPath, 'nginx.conf');
    const nginxContent = await fs.readFile(nginxSrc, 'utf-8');
    await fs.writeFile(nginxDest, nginxContent);
    allFiles.push('nginx.conf');
  }

  // Step 5: Generate docker-compose.yml (development)
  const composeContent = generateDockerCompose(serviceName, database, 'development');
  await fs.writeFile(path.join(projectPath, 'docker-compose.yml'), composeContent);
  allFiles.push('docker-compose.yml');

  // Step 6: Generate docker-compose.prod.yml (production)
  const composeProdContent = generateDockerCompose(serviceName, database, 'production');
  await fs.writeFile(path.join(projectPath, 'docker-compose.prod.yml'), composeProdContent);
  allFiles.push('docker-compose.prod.yml');

  // Step 7: Generate deployment documentation
  const docsDir = path.join(projectPath, 'docs');
  await fs.mkdir(docsDir, { recursive: true });

  const docsSrc = path.join(templatesDir, 'docs', 'deployment-docker.md');
  let docsContent = await fs.readFile(docsSrc, 'utf-8');
  docsContent = docsContent
    .replace(/\{\{PROJECT_NAME\}\}/g, projectName || 'MyApp')
    .replace(/\{\{PROJECT_NAME_LOWER\}\}/g, serviceName);
  await fs.writeFile(path.join(docsDir, 'deployment-docker.md'), docsContent);
  allFiles.push('docs/deployment-docker.md');

  // Step 8: Track installed plugin
  await sdk.trackInstalledPlugin({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    version: PLUGIN_VERSION,
    files: allFiles,
    config: { framework, database }
  });

  console.log(`Docker deployment generated: ${allFiles.length} files`);

  return {
    success: true,
    files: allFiles,
    warnings,
    instructions: [
      'Development: docker compose up',
      'Production: docker compose -f docker-compose.prod.yml up -d --build',
      'See docs/deployment-docker.md for full guide'
    ]
  };
}

/**
 * Generate docker-compose configuration
 */
function generateDockerCompose(serviceName, database, environment) {
  const isProd = environment === 'production';

  // Database service configuration
  let dbService = '';
  let volumes = '';
  let dependsOn = '';
  let defaultDbUrl = '';

  if (database === 'postgresql') {
    defaultDbUrl = `postgres://postgres:postgres@db:5432/${serviceName}`;
    dependsOn = `depends_on:
      db:
        condition: service_healthy`;
    dbService = `
  db:
    image: postgres:16-alpine
    container_name: ${serviceName}-db
    restart: unless-stopped
    environment:
      POSTGRES_USER: \${POSTGRES_USER:-postgres}
      POSTGRES_PASSWORD: \${POSTGRES_PASSWORD:-postgres}
      POSTGRES_DB: \${POSTGRES_DB:-${serviceName}}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "\${DB_PORT:-5432}:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 10s
      timeout: 5s
      retries: 5`;
    volumes = `
volumes:
  postgres_data:`;
  } else if (database === 'mongodb') {
    defaultDbUrl = `mongodb://mongo:mongo@db:27017/${serviceName}?authSource=admin`;
    dependsOn = `depends_on:
      db:
        condition: service_healthy`;
    dbService = `
  db:
    image: mongo:7
    container_name: ${serviceName}-db
    restart: unless-stopped
    environment:
      MONGO_INITDB_ROOT_USERNAME: \${MONGO_USER:-mongo}
      MONGO_INITDB_ROOT_PASSWORD: \${MONGO_PASSWORD:-mongo}
    volumes:
      - mongo_data:/data/db
    ports:
      - "\${DB_PORT:-27017}:27017"
    healthcheck:
      test: echo 'db.runCommand("ping").ok' | mongosh localhost:27017/test --quiet
      interval: 10s
      timeout: 5s
      retries: 5`;
    volumes = `
volumes:
  mongo_data:`;
  }

  if (isProd) {
    return `# Production docker-compose configuration
# Usage: docker compose -f docker-compose.prod.yml up -d

version: "3.9"

services:
  app:
    build:
      context: .
      dockerfile: Dockerfile
    container_name: ${serviceName}-app
    restart: unless-stopped
    ports:
      - "\${PORT:-3000}:3000"
    environment:
      NODE_ENV: production
      DATABASE_URL: \${DATABASE_URL}
      JWT_SECRET: \${JWT_SECRET}
    ${dependsOn}
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:3000/api/health"]
      interval: 30s
      timeout: 10s
      retries: 3
${dbService}
${volumes}`;
  }

  return `# Development docker-compose configuration
# Usage: docker compose up

version: "3.9"

services:
  app:
    build:
      context: .
      dockerfile: Dockerfile.dev
    container_name: ${serviceName}-dev
    restart: unless-stopped
    ports:
      - "\${PORT:-3000}:3000"
    volumes:
      - .:/app
      - /app/node_modules
    environment:
      NODE_ENV: development
      DATABASE_URL: \${DATABASE_URL:-${defaultDbUrl || 'file:./dev.db'}}
      JWT_SECRET: \${JWT_SECRET:-dev-secret-change-in-production}
    ${dependsOn}
${dbService}
${volumes}`;
}

/**
 * Get plugin information
 */
export function getInfo() {
  return {
    name: PLUGIN_NAME,
    version: PLUGIN_VERSION,
    description: 'Docker deployment with optimized multi-stage builds',
    supportedFrameworks: SUPPORTED_FRAMEWORKS,
    features: [
      'Multi-stage Dockerfiles for minimal images',
      'Framework-specific optimizations',
      'Development with hot reload',
      'Production health checks',
      'Database containers (PostgreSQL, MongoDB)',
      'Security: non-root user'
    ]
  };
}

export default { generate, getInfo };
