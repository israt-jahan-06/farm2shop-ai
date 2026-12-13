import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { UserRole } from '../types';

declare const process: {
  env: Record<string, string | undefined>;
};

type AuthStorageAdapter = {
  getItem: (key: string) => Promise<string | null> | string | null;
  setItem: (key: string, value: string) => Promise<void> | void;
  removeItem: (key: string) => Promise<void> | void;
};

const memoryFallback = new Map<string, string>();

const webStorageAdapter: AuthStorageAdapter = {
  getItem: (key) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      // Fallback to in-memory storage if localStorage is restricted
    }
    return memoryFallback.get(key) ?? null;
  },
  setItem: (key, value) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
        return;
      }
    } catch {
      // Fallback to in-memory storage if localStorage is restricted
    }
    memoryFallback.set(key, value);
  },
  removeItem: (key) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
        return;
      }
    } catch {
      // Fallback to in-memory storage if localStorage is restricted
    }
    memoryFallback.delete(key);
  },
};

const authStorage: AuthStorageAdapter =
  Platform.OS === 'web' ? webStorageAdapter : AsyncStorage;

export function getSupabaseConfig(): { url: string; anonKey: string } {
  const url = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim();
  const anonKey = (
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
    ''
  ).trim();
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getSupabaseConfig();
  return Boolean(url && anonKey);
}

const clientCache: Partial<Record<UserRole, SupabaseClient>> = {};
let appStateSubscribed = false;

function ensureAppStateRefreshListener() {
  if (appStateSubscribed || Platform.OS === 'web') return;
  appStateSubscribed = true;

  AppState.addEventListener('change', (nextState) => {
    const clients = Object.values(clientCache);
    for (const client of clients) {
      if (!client) continue;
      if (nextState === 'active') {
        void client.auth.startAutoRefresh();
      } else {
        void client.auth.stopAutoRefresh();
      }
    }
  });
}

/**
 * Returns a role-scoped Supabase client.
 * All three apps share one Supabase project, while isolated storage keys
 * (`ankur-auth-farmer`, `ankur-auth-buyer`, `ankur-auth-rider`) allow all
 * three web apps to run on the same origin without overwriting each other's sessions.
 */
export function getSupabaseClient(role: UserRole): SupabaseClient | null {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) {
    return null;
  }

  const existing = clientCache[role];
  if (existing) {
    return existing;
  }

  const client = createClient(url, anonKey, {
    auth: {
      storage: authStorage,
      storageKey: `ankur-auth-${role}`,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });

  clientCache[role] = client;
  ensureAppStateRefreshListener();
  return client;
}
