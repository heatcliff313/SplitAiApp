import 'react-native-url-polyfill/auto';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from './env';
import { secureStorage } from './secureStorage';

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: secureStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

export class SupabaseNotConfiguredError extends Error {
  constructor() {
    super(
      'Supabase belum dikonfigurasi. Isi EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_ANON_KEY di berkas .env.',
    );
    this.name = 'SupabaseNotConfiguredError';
  }
}

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new SupabaseNotConfiguredError();
  return supabase;
}

export type SessionBootstrap =
  | { ready: true; userId: string }
  | { ready: false; reason: 'unconfigured' };

/**
 * Membuat sesi anonim bila belum ada. Tidak ada layar registrasi:
 * perangkat langsung mendapat identitas yang dipakai aturan akses baris.
 */
export async function ensureAnonymousSession(): Promise<SessionBootstrap> {
  if (!supabase) return { ready: false, reason: 'unconfigured' };

  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  if (data.session) {
    return { ready: true, userId: data.session.user.id };
  }

  const { data: signedIn, error: signInError } = await supabase.auth.signInAnonymously();
  if (signInError) throw signInError;

  const userId = signedIn.user?.id;
  if (!userId) {
    throw new Error('Sesi anonim tidak mengembalikan identitas pengguna.');
  }
  return { ready: true, userId };
}
