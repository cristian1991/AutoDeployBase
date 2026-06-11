/**
 * Database Utilities
 * Helper functions for common database operations
 */

import { createServerClient } from './supabase-server';
import type { Database } from '@/types/supabase';

type Tables = Database['public']['Tables'];
type TableName = keyof Tables;

export interface QueryOptions {
  select?: string;
  order?: { column: string; ascending?: boolean };
  limit?: number;
  offset?: number;
  filters?: Record<string, any>;
}

export interface PaginationResult<T> {
  data: T[];
  count: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/**
 * Query records from a table with options
 */
export async function query<T extends TableName>(
  table: T,
  options: QueryOptions = {}
): Promise<Tables[T]['Row'][]> {
  const supabase = await createServerClient();
  
  let queryBuilder = supabase
    .from(table)
    .select(options.select || '*');

  // Apply filters
  if (options.filters) {
    for (const [key, value] of Object.entries(options.filters)) {
      if (value !== undefined && value !== null) {
        queryBuilder = queryBuilder.eq(key, value);
      }
    }
  }

  // Apply ordering
  if (options.order) {
    queryBuilder = queryBuilder.order(options.order.column, {
      ascending: options.order.ascending ?? true,
    });
  }

  // Apply pagination
  if (options.limit) {
    queryBuilder = queryBuilder.limit(options.limit);
  }
  if (options.offset) {
    queryBuilder = queryBuilder.range(options.offset, options.offset + (options.limit || 10) - 1);
  }

  const { data, error } = await queryBuilder;

  if (error) {
    throw new Error(`Query failed: ${error.message}`);
  }

  return (data || []) as Tables[T]['Row'][];
}

/**
 * Query a single record by ID or filters
 */
export async function queryOne<T extends TableName>(
  table: T,
  idOrFilters: string | Record<string, any>,
  select?: string
): Promise<Tables[T]['Row'] | null> {
  const supabase = await createServerClient();
  
  let queryBuilder = supabase
    .from(table)
    .select(select || '*');

  if (typeof idOrFilters === 'string') {
    queryBuilder = queryBuilder.eq('id', idOrFilters);
  } else {
    for (const [key, value] of Object.entries(idOrFilters)) {
      queryBuilder = queryBuilder.eq(key, value);
    }
  }

  const { data, error } = await queryBuilder.single();

  if (error && error.code !== 'PGRST116') {
    throw new Error(`Query failed: ${error.message}`);
  }

  return data as Tables[T]['Row'] | null;
}

/**
 * Insert a record
 */
export async function insert<T extends TableName>(
  table: T,
  record: Tables[T]['Insert']
): Promise<Tables[T]['Row']> {
  const supabase = await createServerClient();
  
  const { data, error } = await supabase
    .from(table)
    .insert(record as any)
    .select()
    .single();

  if (error) {
    throw new Error(`Insert failed: ${error.message}`);
  }

  return data as Tables[T]['Row'];
}

/**
 * Update a record
 */
export async function update<T extends TableName>(
  table: T,
  id: string,
  updates: Tables[T]['Update']
): Promise<Tables[T]['Row']> {
  const supabase = await createServerClient();
  
  const { data, error } = await supabase
    .from(table)
    .update(updates as any)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    throw new Error(`Update failed: ${error.message}`);
  }

  return data as Tables[T]['Row'];
}

/**
 * Delete a record
 */
export async function remove<T extends TableName>(
  table: T,
  id: string
): Promise<void> {
  const supabase = await createServerClient();
  
  const { error } = await supabase
    .from(table)
    .delete()
    .eq('id', id);

  if (error) {
    throw new Error(`Delete failed: ${error.message}`);
  }
}

/**
 * Paginated query
 */
export async function paginate<T extends TableName>(
  table: T,
  page: number = 1,
  pageSize: number = 10,
  options: Omit<QueryOptions, 'limit' | 'offset'> = {}
): Promise<PaginationResult<Tables[T]['Row']>> {
  const supabase = await createServerClient();
  const offset = (page - 1) * pageSize;

  // Get total count
  let countQuery = supabase
    .from(table)
    .select('*', { count: 'exact', head: true });

  if (options.filters) {
    for (const [key, value] of Object.entries(options.filters)) {
      if (value !== undefined && value !== null) {
        countQuery = countQuery.eq(key, value);
      }
    }
  }

  const { count } = await countQuery;

  // Get data
  const data = await query(table, {
    ...options,
    limit: pageSize,
    offset,
  });

  return {
    data,
    count: count || 0,
    page,
    pageSize,
    totalPages: Math.ceil((count || 0) / pageSize),
  };
}

/**
 * Subscribe to real-time changes on a table
 */
export function subscribe<T extends TableName>(
  table: T,
  callback: (payload: {
    eventType: 'INSERT' | 'UPDATE' | 'DELETE';
    new: Tables[T]['Row'] | null;
    old: Tables[T]['Row'] | null;
  }) => void,
  options?: {
    event?: 'INSERT' | 'UPDATE' | 'DELETE' | '*';
    filter?: string;
  }
) {
  // This must be called from the client side
  if (typeof window === 'undefined') {
    console.warn('subscribe() should be called from the client side');
    return () => {};
  }

  const { createClient } = require('./supabase');
  const supabase = createClient();

  const channel = supabase
    .channel(`${table}-changes`)
    .on(
      'postgres_changes',
      {
        event: options?.event || '*',
        schema: 'public',
        table: table as string,
        filter: options?.filter,
      },
      (payload: any) => {
        callback({
          eventType: payload.eventType,
          new: payload.new,
          old: payload.old,
        });
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
