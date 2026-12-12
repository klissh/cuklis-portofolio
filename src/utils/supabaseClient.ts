import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let publicClient: SupabaseClient | null = null;

/**
 * Mengembalikan klien Supabase publik dengan lazy initialization untuk
 * operasi baca (`SELECT`) agar `next build` tidak gagal saat env kosong.
 */
export function getSupabasePublicClient(): SupabaseClient {
  if (publicClient) return publicClient;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY environment variable.'
    );
  }

  publicClient = createClient(supabaseUrl, supabaseAnonKey);
  return publicClient;
}
