/**
 * Public environment. NEXT_PUBLIC_* values are inlined at build time, so they must be referenced literally.
 * Server-only secrets are read in src/lib/env.server.ts.
 */
export const publicEnv = {
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "",
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "",
};

export function isSupabaseConfigured(): boolean {
  return /^https?:\/\//.test(publicEnv.supabaseUrl) && publicEnv.supabaseAnonKey.length > 20;
}

export function isPushConfigured(): boolean {
  return publicEnv.vapidPublicKey.length > 20;
}
