import { useCallback, useEffect, useState } from 'react';

export type ThemeId = 'dark-terminal' | 'light-blueprint';

// Deliberate legacy key: the `proof-console.` prefix predates the sentinel-ops
// rebrand and is kept so stored preferences survive it (theme-system spec:
// "Persistence key is stable legacy"). Do NOT rename — renaming silently
// resets every returning visitor's stored theme, with no recovery path.
const STORAGE_KEY = 'proof-console.theme';

const THEME_IDS: ThemeId[] = ['dark-terminal', 'light-blueprint'];
const FALLBACK_THEME: ThemeId = 'dark-terminal';

function isThemeId(value: unknown): value is ThemeId {
  return THEME_IDS.includes(value as ThemeId);
}

function readStoredTheme(): ThemeId | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isThemeId(stored) ? stored : null;
  } catch {
    // localStorage unavailable (private mode) — behave as "no stored preference".
    return null;
  }
}

/**
 * Theme resolution: stored user preference > static default > built-in
 * fallback. The site is static, so the default comes from content constants
 * (src/content.ts) rather than loaded data. State holds only the user's
 * explicit choice, so localStorage is written only on explicit toggle,
 * keeping "no stored preference" meaningful for visitors who never chose.
 */
export function useTheme(defaultTheme: ThemeId | null) {
  const [userTheme, setUserTheme] = useState<ThemeId | null>(readStoredTheme);

  const theme: ThemeId = userTheme ?? (isThemeId(defaultTheme) ? defaultTheme : FALLBACK_THEME);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = useCallback(() => {
    const next: ThemeId = theme === 'dark-terminal' ? 'light-blueprint' : 'dark-terminal';
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Persisting the theme is best-effort only.
    }
    setUserTheme(next);
  }, [theme]);

  return { theme, toggleTheme };
}