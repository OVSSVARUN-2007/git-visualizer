export type ColorSchemePreference = 'dark' | 'light' | 'system';

const STORAGE_KEY = 'gitverse-color-scheme';

export function getStoredColorScheme(): ColorSchemePreference {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // Ignore storage access errors
  }
  return 'dark';
}

export function applyColorScheme(pref: ColorSchemePreference): void {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', pref === 'system' ? 'light dark' : pref);
  }
  try {
    localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    // Ignore storage access errors
  }
}

export function resolveEffectiveScheme(pref: ColorSchemePreference): 'dark' | 'light' {
  if (pref === 'dark' || pref === 'light') return pref;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches) {
    return 'light';
  }
  return 'dark';
}
