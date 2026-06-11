const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
/**
 * Turso Database Generator
 *
 * Generates Turso/libSQL client setup with Drizzle ORM.
 * Edge-ready SQLite database with global replication.
 *
 * Structure:
 *   turso/
 *   ├── manifest.json
 *   ├── generator.js          # This file
 *   └── templates/
 *       ├── lib/
 *       │   ├── db.ts
 *       │   └── schema.ts
 *       ├── drizzle.config.ts
 *       └── .env.database.example
 */

const PLUGIN_NAME = 'database-turso';
const PLUGIN_VERSION = '1.0.0';

/**
 * Generate Turso database files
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
 * Define your tables using Drizzle ORM for SQLite
 */

import {
  sqliteTable,
  text,
  integer,
  real,
  blob,
  index,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import { relations, sql } from 'drizzle-orm';
import { createId } from '@paralleldrive/cuid2';

// Helper for generating IDs
const id = () => text('id').primaryKey().$defaultFn(() => createId());
const timestamps = {
  createdAt: text('created_at').default(sql\`CURRENT_TIMESTAMP\`).notNull(),
  updatedAt: text('updated_at').default(sql\`CURRENT_TIMESTAMP\`).notNull(),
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
export const users = sqliteTable('users', {
  id: id(),
  email: text('email').unique().notNull(),
  name: text('name'),
  avatarUrl: text('avatar_url'),
  role: text('role', { enum: ['user', 'admin'] }).default('user').notNull(),
  ...timestamps,
}, (table) => ({
  emailIdx: uniqueIndex('users_email_idx').on(table.email),
}));

// Example: Posts table
export const posts = sqliteTable('posts', {
  id: id(),
  title: text('title').notNull(),
  slug: text('slug').unique().notNull(),
  content: text('content'),
  published: integer('published', { mode: 'boolean' }).default(false).notNull(),
  authorId: text('author_id').notNull().references(() => users.id),
  ...timestamps,
}, (table) => ({
  slugIdx: uniqueIndex('posts_slug_idx').on(table.slug),
  authorIdx: index('posts_author_idx').on(table.authorId),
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

  let code = `export const ${tableName} = sqliteTable('${tableName}', {\n`;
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
  case 'text':
    drizzleType = `text('${name}')`;
    break;
  case 'int':
  case 'integer':
    drizzleType = `integer('${name}')`;
    break;
  case 'float':
  case 'decimal':
    drizzleType = `real('${name}')`;
    break;
  case 'boolean':
  case 'bool':
    drizzleType = `integer('${name}', { mode: 'boolean' })`;
    break;
  case 'date':
  case 'datetime':
    drizzleType = `text('${name}')`; // SQLite stores dates as text
    break;
  case 'json':
    drizzleType = `text('${name}', { mode: 'json' })`;
    break;
  case 'blob':
  case 'binary':
    drizzleType = `blob('${name}')`;
    break;
  default:
    drizzleType = `text('${name}')`;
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
    description: 'Turso edge SQLite with Drizzle ORM',
    dependencies: ['@libsql/client', 'drizzle-orm'],
    devDependencies: ['drizzle-kit']
  };
}

export default { generate, getInfo };
