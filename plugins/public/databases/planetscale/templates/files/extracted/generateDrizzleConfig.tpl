/**
 * Drizzle Kit Configuration
 * Used for migrations and schema management
 */

import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './lib/schema.ts',
  out: './drizzle/migrations',
  dialect: 'mysql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  // PlanetScale specific settings
  tablesFilter: ['!_prisma_migrations'], // Ignore if migrating from Prisma
  verbose: true,
  strict: true,
});
