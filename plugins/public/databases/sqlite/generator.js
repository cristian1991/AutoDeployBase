import fs from 'fs';
/**
 * SQLite Database Generator
 *
 * This generator uses file-based templates instead of code-as-strings.
 * It generates Prisma schema, database utilities, backup scripts, and more.
 *
 * Structure:
 *   sqlite/
 *   ├── manifest.json
 *   ├── generator.js          # This file (orchestrator)
 *   └── templates/
 *       ├── lib/
 *       │   ├── prisma.ts
 *       │   ├── db.ts
 *       │   └── sqlite-utils.ts
 *       ├── prisma/
 *       │   ├── schema.prisma.template
 *       │   ├── seed.ts
 *       │   └── .gitignore
 *       ├── scripts/
 *       │   └── backup-db.ts
 *       └── .env.database.example
 */

import path from 'path';
import { fileURLToPath } from 'url';
import sdk from '../../../../core/plugin-sdk.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

// Plugin metadata
const PLUGIN_NAME = 'database-sqlite';
const PLUGIN_VERSION = '1.0.0';

/**
 * Generate SQLite database files in the target project
 *
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @param {string} context.projectPath - Target project directory
 * @param {string} context.projectName - Project name
 * @param {Array} context.entities - Entity definitions for schema generation
 * @returns {Promise<Object>} Generation result
 */
export async function generate(config, context) {
  const { projectPath, projectName, entities = [] } = context;
  const allFiles = [];
  const warnings = [];

  console.log('Generating SQLite database setup...');

  // Step 1: Write root-level database files
  const rootFiles = [
    { source: path.join(__dirname, 'templates', 'lib', 'prisma.ts'), target: path.join(projectPath, 'lib', 'prisma.ts') },
    { source: path.join(__dirname, 'templates', 'lib', 'db.ts'), target: path.join(projectPath, 'lib', 'db.ts') },
    { source: path.join(__dirname, 'templates', 'lib', 'sqlite-utils.ts'), target: path.join(projectPath, 'lib', 'sqlite-utils.ts') },
    { source: path.join(__dirname, 'templates', 'prisma', 'seed.ts'), target: path.join(projectPath, 'prisma', 'seed.ts') },
    { source: path.join(__dirname, 'templates', 'prisma', '.gitignore'), target: path.join(projectPath, 'prisma', '.gitignore') },
    { source: path.join(__dirname, 'templates', 'scripts', 'backup-db.ts'), target: path.join(projectPath, 'scripts', 'backup-db.ts') },
    { source: path.join(__dirname, 'templates', '.env.database.example'), target: path.join(projectPath, '.env.database.example') }
  ];

  for (const file of rootFiles) {
    fs.mkdirSync(path.dirname(file.target), { recursive: true });
    fs.writeFileSync(file.target, fs.readFileSync(file.source, 'utf8'));
    allFiles.push(path.relative(projectPath, file.target).replace(/\\/g, '/'));
  }

  // Step 2: Generate Prisma schema with entities if provided
  if (entities.length > 0) {
    const schemaContent = generatePrismaSchema(projectName, entities);
    const schemaPath = path.join(projectPath, 'prisma', 'schema.prisma');
    fs.mkdirSync(path.dirname(schemaPath), { recursive: true });
    fs.writeFileSync(schemaPath, schemaContent);
    allFiles.push('prisma/schema.prisma');
  } else {
    const schemaTemplate = path.join(__dirname, 'templates', 'prisma', 'schema.prisma.template');
    const schemaPath = path.join(projectPath, 'prisma', 'schema.prisma');
    fs.mkdirSync(path.dirname(schemaPath), { recursive: true });
    fs.writeFileSync(schemaPath, fs.readFileSync(schemaTemplate, 'utf8'));
    allFiles.push('prisma/schema.prisma');
  }

  // Step 3: Register Prisma schema for merging
  await sdk.registerPrismaSchema({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    schemaFile: 'prisma/schema.prisma'
  });

  // Step 4: Add npm scripts to package.json
  writePackageScripts(projectPath, {
    'db:push': 'prisma db push',
    'db:migrate': 'prisma migrate dev',
    'db:seed': 'prisma db seed',
    'db:studio': 'prisma studio',
    'db:generate': 'prisma generate',
    'db:backup': 'npx ts-node scripts/backup-db.ts',
    'db:check': 'npx ts-node scripts/backup-db.ts --check',
    postinstall: 'prisma generate'
  });

  // Step 5: Track installed plugin
  await sdk.trackInstalledPlugin({
    pluginName: PLUGIN_NAME,
    projectDir: projectPath,
    version: PLUGIN_VERSION,
    files: allFiles,
    config: {
      provider: 'sqlite',
      entities: entities.map(e => e.name)
    }
  });

  console.log(`SQLite setup generated: ${allFiles.length} files`);

  return {
    success: true,
    files: allFiles,
    warnings,
    instructions: [
      'Set DATABASE_URL in your .env file (default: file:./prisma/dev.db)',
      'Push schema to database: bun run db:push',
      'Generate Prisma client: bun run db:generate',
      'Open Prisma Studio: bun run db:studio',
      'Create backup: bun run db:backup',
      'Check integrity: bun run db:check'
    ]
  };
}

/**
 * Generate Prisma schema with entity models for SQLite
 */
function generatePrismaSchema(projectName, entities) {
  let schema = readTemplate('extracted', 'prismaSchemaBase.tpl').replaceAll('{{projectName}}', String(projectName));

  // Generate models for each entity
  for (const entity of entities) {
    schema += generateModel(entity);
  }

  return schema;
}

/**
 * Generate a Prisma model from entity definition
 */
function generateModel(entity) {
  const name = entity.name;
  const fields = entity.fields || [];

  let model = `model ${name} {\n`;

  // SQLite uses cuid for id
  model += '  id        String   @id @default(cuid())\n';

  // Add entity fields
  for (const field of fields) {
    model += `  ${field.name.padEnd(10)} ${mapFieldTypeToPrisma(field.type)}`;

    if (field.required === false) {
      model += '?';
    }

    if (field.unique) {
      model += ' @unique';
    }

    if (field.default !== undefined) {
      model += ` @default(${formatDefault(field.default, field.type)})`;
    }

    model += '\n';
  }

  // Add timestamps
  model += '  createdAt DateTime @default(now())\n';
  model += '  updatedAt DateTime @updatedAt\n';

  // Add relations if defined
  if (entity.relations) {
    model += '\n';
    for (const relation of entity.relations) {
      model += generateRelation(relation);
    }
  }

  model += '}\n\n';
  return model;
}

/**
 * Generate relation fields
 */
function generateRelation(relation) {
  let line = `  ${relation.name} `;

  if (relation.type === 'one') {
    line += `${relation.model}? @relation(fields: [${relation.name}Id], references: [id])\n`;
    line += `  ${relation.name}Id String?\n`;
  } else if (relation.type === 'many') {
    line += `${relation.model}[]\n`;
  }

  return line;
}

/**
 * Map field types to Prisma types (SQLite has limited types)
 */
function mapFieldTypeToPrisma(type) {
  const typeMap = {
    string: 'String',
    text: 'String',
    int: 'Int',
    integer: 'Int',
    float: 'Float',
    decimal: 'Float', // SQLite doesn't have decimal
    boolean: 'Boolean',
    bool: 'Boolean',
    date: 'DateTime',
    datetime: 'DateTime',
    json: 'String', // SQLite stores JSON as text
    email: 'String',
    url: 'String',
    uuid: 'String',
    bigint: 'BigInt',
    bytes: 'Bytes'
  };
  return typeMap[type?.toLowerCase()] || 'String';
}

/**
 * Format default values for Prisma
 */
function formatDefault(value, type) {
  if (typeof value === 'string') {
    if (value === 'now()' || value === 'cuid()' || value === 'uuid()') {
      return value;
    }
    return `"${value}"`;
  }
  if (typeof value === 'boolean') {
    return value.toString();
  }
  return value;
}

/**
 * Get plugin information
 */
export function getInfo() {
  return {
    name: PLUGIN_NAME,
    version: PLUGIN_VERSION,
    description: 'SQLite database with Prisma ORM',
    dependencies: ['@prisma/client'],
    devDependencies: ['prisma', 'ts-node'],
    features: ['transactions', 'fileBasedStorage', 'zeroDependencies', 'fullTextSearch']
  };
}

export default { generate, getInfo };

function writePackageScripts(projectPath, scripts) {
  const packageJsonPath = path.join(projectPath, 'package.json');
  if (!fs.existsSync(packageJsonPath)) {
    return;
  }

  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  packageJson.scripts = {
    ...(packageJson.scripts || {}),
    ...scripts
  };
  fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2));
}
