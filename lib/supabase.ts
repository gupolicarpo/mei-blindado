import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta as any).env?.VITE_SUPABASE_URL ?? '';
const supabaseKey = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY ?? '';
const supabaseProjectRef = supabaseUrl
  ? (() => {
      try {
        return new URL(supabaseUrl).hostname.split('.')[0] ?? '';
      } catch {
        return '';
      }
    })()
  : '';

export const supabaseConfigured = !!(supabaseUrl && supabaseKey);
export const supabaseAuthStorageKey = supabaseProjectRef ? `sb-${supabaseProjectRef}-auth-token` : '';
export const supabaseAuthCodeVerifierKey = supabaseAuthStorageKey
  ? `${supabaseAuthStorageKey}-code-verifier`
  : '';

export const supabase = supabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        detectSessionInUrl: false,
        persistSession: true,
        autoRefreshToken: true,
        flowType: 'pkce',
        storage: window.localStorage,
        debug: true,
      },
    })
  : createClient('https://placeholder.supabase.co', 'placeholder');

export interface Profile {
  id: string;
  email: string;
  name: string | null;
  avatar_url: string | null;
  is_pro: boolean;
  stripe_payment_id: string | null;
  pro_activated_at: string | null;
  created_at: string;
}

export interface DbTransaction {
  id: string;
  user_id: string;
  date: string;
  description: string;
  amount: number;
  type: 'REVENUE' | 'EXPENSE';
  platform: string | null;
  cnpj: string | null;
  source: string;
  created_at: string;
}

export interface DbDasPayment {
  id: string;
  user_id: string;
  month: number;
  year: number;
  paid: boolean;
}

export interface DbCategory {
  id: string;
  user_id: string;
  name: string;
  position: number;
}
