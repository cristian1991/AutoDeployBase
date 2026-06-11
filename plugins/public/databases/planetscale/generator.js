const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
/**
 * PlanetScale Database Generator
 *
 * Generates PlanetScale client setup with Drizzle ORM.
 * Edge-ready, serverless MySQL database.
 *
 * Structure:
 *   planetscale/
 *   ├── manifest.json
 *   ├── generator.js          # This file
 *   └── templates/
 *       ├── lib/
 *       │   ├── db.ts
 *       │   └── schema.ts
 *       ├── drizzle.config.ts
 *       └── .env.database.example
 */

const PLUGIN_NAME = 'database-planetscale';
const PLUGIN_VERSION = '1.0.0';

/**
 * Generate PlanetScale database files
 *
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @returns {Array<{path: string, content: string}>}
 */
export async function generate(config, context) {
  const files = [];
  const entities = context?.entities || [];

  // Database client
  files.push(generateDbClient());

  // Schema with entities
  files.push(generateSchema(entities));

  // Drizzle config
  files.push(generateDrizzleConfig());

  // Database utilities
  files.push(generateDbUtils());

  // Env example
  files.push(generateEnvExample());

  return files;
}

function generateDbClient() {
  return {
    path: 'lib/db.ts',
    content: readTemplate('extracted', 'generateDbClient.tpl')
  };
}

function generateSchema(entities) {
  let schemaContent = `/**
 * Database Schema
 * Define your tables using Drizzle ORM
 */

import {
  mysqlTable,
  varchar,
  text,
  int,
  boolean,
  timestamp,
  json,
  decimal,
  mysqlEnum,
  index,
  uniqueIndex,
} from 'drizzle-orm/mysql-core';
import { relations } from 'drizzle-orm';
import { createId } from '@paralleldrive/cuid2';

// Helper for generating IDs
const id = () => varchar('id', { length: 128 }).primaryKey().$defaultFn(() => createId());
const timestamps = {
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().onUpdateNow().notNull(),
};

`;

  // Generate entity tables if provided
  if (entities.length > 0) {
    for (const entity of entities) {
      schemaContent += generateEntityTable(entity);
    }
  } else {
    // Add example tables
    schemaContent += `// Example: Users table
export const users = mysqlTable('users', {
  id: id(),
  email: varchar('email', { length: 255 }).unique().notNull(),
  name: varchar('name', { length: 255 }),
  avatarUrl: text('avatar_url'),
  role: mysqlEnum('role', ['user', 'admin']).default('user').notNull(),
  ...timestamps,
}, (table) => ({
  emailIdx: uniqueIndex('email_idx').on(table.email),
}));

// Example: Posts table
export const posts = mysqlTable('posts', {
  id: id(),
  title: varchar('title', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).unique().notNull(),
  content: text('content'),
  published: boolean('published').default(false).notNull(),
  authorId: varchar('author_id', { length: 128 }).notNull(),
  ...timestamps,
}, (table) => ({
  slugIdx: uniqueIndex('slug_idx').on(table.slug),
  authorIdx: index('author_idx').on(table.authorId),
}));

// Define relations
export const usersRelations = relations(users, ({ many }) => ({
  posts: many(posts),
}));

export const postsRelations = relations(posts, ({ one }) => ({
  author: one(users, {
    fields: [posts.authorId],
    references: [users.id],
  }),
}));
`;
  }

  // Add type exports
  schemaContent += `
// Type exports for use in application
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Post = typeof posts.$inferSelect;
export type NewPost = typeof posts.$inferInsert;
`;

  return {
    path: 'lib/schema.ts',
    content: schemaContent
  };
}

function generateEntityTable(entity) {
  const tableName = entity.name.toLowerCase() + 's';
  const fields = entity.fields || [];

  let code = `export const ${tableName} = mysqlTable('${tableName}', {\n`;
  code += '  id: id(),\n';

  for (const field of fields) {
    code += `  ${field.name}: ${mapFieldToDrizzle(field)},\n`;
  }

  code += '  ...timestamps,\n';
  code += '});\n\n';

  return code;
}

function mapFieldToDrizzle(field) {
  const { name, type, required, unique, defaultValue } = field;
  let drizzleType;

  switch (type?.toLowerCase()) {
  case 'string':
  case 'email':
  case 'url':
    drizzleType = `varchar('${name}', { length: 255 })`;
    break;
  case 'text':
    drizzleType = `text('${name}')`;
    break;
  case 'int':
  case 'integer':
    drizzleType = `int('${name}')`;
    break;
  case 'float':
  case 'decimal':
    drizzleType = `decimal('${name}', { precision: 10, scale: 2 })`;
    break;
  case 'boolean':
  case 'bool':
    drizzleType = `boolean('${name}')`;
    break;
  case 'date':
  case 'datetime':
    drizzleType = `timestamp('${name}')`;
    break;
  case 'json':
    drizzleType = `json('${name}')`;
    break;
  default:
    drizzleType = `varchar('${name}', { length: 255 })`;
  }

  if (unique) {
    drizzleType += '.unique()';
  }
  if (required !== false) {
    drizzleType += '.notNull()';
  }
  if (defaultValue !== undefined) {
    if (typeof defaultValue === 'string') {
      drizzleType += `.default('${defaultValue}')`;
    } else if (typeof defaultValue === 'boolean') {
      drizzleType += `.default(${defaultValue})`;
    } else {
      drizzleType += `.default(${defaultValue})`;
    }
  }

  return drizzleType;
}

function generateDrizzleConfig() {
  return {
    path: 'drizzle.config.ts',
    content: readTemplate('extracted', 'generateDrizzleConfig.tpl')
  };
}

function generateDbUtils() {
  return {
    path: 'lib/db-utils.ts',
    content: readTemplate('extracted', 'generateDbUtils.tpl')
  };
}

function generateEnvExample() {
  return {
    path: '.env.database.example',
    content: readTemplate('extracted', 'generateEnvExample.tpl')
  };
}

/**
 * Get plugin information
 */
export function getInfo() {
  return {
    name: PLUGIN_NAME,
    version: PLUGIN_VERSION,
    description: 'PlanetScale serverless MySQL with Drizzle ORM',
    dependencies: ['@planetscale/database', 'drizzle-orm'],
    devDependencies: ['drizzle-kit']
  };
}

export default { generate, getInfo };
