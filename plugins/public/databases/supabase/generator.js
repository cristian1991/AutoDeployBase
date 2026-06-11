const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readTemplate(...segments) {
  return fs.readFileSync(path.join(__dirname, 'templates', 'files', ...segments), 'utf8');
}

import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
/**
 * Supabase Database Generator
 *
 * Generates Supabase client setup, server-side helpers, and database utilities.
 * Supports auth integration, real-time subscriptions, and storage.
 *
 * Structure:
 *   supabase/
 *   ├── manifest.json
 *   ├── generator.js          # This file
 *   └── templates/
 *       ├── lib/
 *       │   ├── supabase.ts
 *       │   ├── supabase-server.ts
 *       │   ├── supabase-admin.ts
 *       │   └── db.ts
 *       ├── types/
 *       │   └── supabase.ts
 *       └── .env.database.example
 */

const PLUGIN_NAME = 'database-supabase';
const PLUGIN_VERSION = '1.0.0';

/**
 * Generate Supabase database files
 *
 * @param {Object} config - Project configuration
 * @param {Object} context - Generation context
 * @returns {Array<{path: string, content: string}>}
 */
export async function generate(config, context) {
  const framework = context?.framework || config?.framework || 'next';
  const files = [];

  // Core Supabase clients
  files.push(generateSupabaseClient());
  files.push(generateSupabaseServerClient(framework));
  files.push(generateSupabaseAdminClient());

  // Database utilities
  files.push(generateDbUtils());

  // Types placeholder
  files.push(generateTypesPlaceholder());

  // Middleware for auth
  files.push(generateMiddleware(framework));

  // Env example
  files.push(generateEnvExample());

  return files;
}

function generateSupabaseClient() {
  return {
    path: 'lib/supabase.ts',
    content: readTemplate('extracted', 'generateSupabaseClient.tpl')
  };
}

function generateSupabaseServerClient(framework = 'next') {
  return {
    path: 'lib/supabase-server.ts',
    content: framework === 'astro'
      ? readTemplate('extracted', 'generateSupabaseServerClientAstro.tpl')
      : readTemplate('extracted', 'generateSupabaseServerClient.tpl')
  };
}

function generateSupabaseAdminClient() {
  return {
    path: 'lib/supabase-admin.ts',
    content: readTemplate('extracted', 'generateSupabaseAdminClient.tpl')
  };
}

function generateDbUtils() {
  return {
    path: 'lib/db.ts',
    content: readTemplate('extracted', 'generateDbUtils.tpl')
  };
}

function generateTypesPlaceholder() {
  return {
    path: 'types/supabase.ts',
    content: readTemplate('extracted', 'generateTypesPlaceholder.tpl')
  };
}

function generateMiddleware(framework = 'next') {
  return {
    path: 'middleware.ts',
    content: framework === 'astro'
      ? readTemplate('extracted', 'generateMiddlewareAstro.tpl')
      : readTemplate('extracted', 'generateMiddleware.tpl')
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
    description: 'Supabase PostgreSQL database with auth, real-time, and storage',
    dependencies: ['@supabase/supabase-js', '@supabase/ssr'],
    devDependencies: ['supabase']
  };
}

export default { generate, getInfo };
