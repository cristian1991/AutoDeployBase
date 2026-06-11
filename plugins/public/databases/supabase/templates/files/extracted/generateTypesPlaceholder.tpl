/**
 * Supabase Database Types
 * 
 * This file is auto-generated. Run the following command to update:
 *   npm run db:types
 * 
 * Or manually with:
 *   supabase gen types typescript --project-id YOUR_PROJECT_ID > types/supabase.ts
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      // Your tables will be generated here
      // Example:
      // users: {
      //   Row: { id: string; email: string; created_at: string };
      //   Insert: { id?: string; email: string; created_at?: string };
      //   Update: { id?: string; email?: string; created_at?: string };
      //   Relationships: [];
      // };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}

// Helper types
export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row'];
export type InsertTables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Insert'];
export type UpdateTables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Update'];
