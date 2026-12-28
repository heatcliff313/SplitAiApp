export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const isSupabaseConfigured =
  SUPABASE_URL.startsWith('https://') && SUPABASE_ANON_KEY.length > 20;

export const APP_NAME = 'PatunganAI';

// Penanda sementara untuk memastikan perangkat memuat bundel terbaru.
export const APP_BUILD = '2026-12-14.19';
