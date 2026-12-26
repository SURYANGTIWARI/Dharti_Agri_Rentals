// Safe frontend-only Supabase config helper.
// Only reads public VITE_* anon/publishable keys — NEVER references a service role key.

export const supabasePublicConfig = {
  url: import.meta.env.VITE_SUPABASE_URL as string | undefined,
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
}

export function isSupabaseConfigured(): boolean {
  return Boolean(supabasePublicConfig.url && supabasePublicConfig.anonKey)
}
