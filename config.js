// Deathrun Backend Configuration
// Paste your Supabase Project URL and public anon key below for online multiplayer.
// Leave them empty to test locally across multiple tabs in the same browser,
// or enter them anytime from the in-game Settings -> Server Connection panel.

export const DEFAULT_CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
};

const STORAGE_KEY = 'deathrun_supabase_cfg_v1';

export function getSupabaseConfig() {
  let saved = {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch (_) {
    saved = {};
  }
  const url = (saved.url || DEFAULT_CONFIG.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const anonKey = (saved.anonKey || DEFAULT_CONFIG.SUPABASE_ANON_KEY || '').trim();
  return {
    url,
    anonKey,
    isConfigured: Boolean(url && anonKey && /^https?:\/\//i.test(url)),
  };
}

export function saveSupabaseConfig(url, anonKey) {
  try {
    const cleanUrl = (url || '').trim().replace(/\/+$/, '');
    const cleanKey = (anonKey || '').trim();
    if (!cleanUrl && !cleanKey) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ url: cleanUrl, anonKey: cleanKey }));
    }
  } catch (_) {
    // Ignore storage errors in private browsing modes
  }
}
