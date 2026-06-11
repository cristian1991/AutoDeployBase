/**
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

