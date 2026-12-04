// Deathrun Backend Configuration
// Public Supabase Project URL and publishable/anon key for online multiplayer.
// You can also override these anytime from the in-game Settings -> Online Server panel.

export const DEFAULT_CONFIG = {
  SUPABASE_URL: 'https://ocbvjjeexmmgrjsvyfwx.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_ngB39JiI3ddYNrXMUdSVWQ_kq4FRS7J',
};

const STORAGE_KEY = 'deathrun_supabase_cfg_v1';

function normalizeProjectUrl(raw) {
  return (raw || '')
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

export function getSupabaseConfig() {
  let saved = {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch (_) {
    saved = {};
  }
  const url = normalizeProjectUrl(saved.url || DEFAULT_CONFIG.SUPABASE_URL);
  const anonKey = (saved.anonKey || DEFAULT_CONFIG.SUPABASE_ANON_KEY || '').trim();
  return {
    url,
    anonKey,
    isConfigured: Boolean(url && anonKey && /^https?:\/\//i.test(url)),
  };
}

export function saveSupabaseConfig(url, anonKey) {
  try {
    const cleanUrl = normalizeProjectUrl(url);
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
