import { useCallback, useEffect, useState } from 'react';
import type { ThemeId } from '../types';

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
 * Theme resolution: stored user preference > data-supplied default > built-in
 * fallback. State holds only the user's explicit choice, so a late-arriving
 * default (site data loads asynchronously) flows through automatically.
 * localStorage is written only on explicit toggle, keeping "no stored
 * preference" meaningful for visitors who never chose.
 */
export function useTheme(dataDefault: ThemeId | null) {
  const [userTheme, setUserTheme] = useState<ThemeId | null>(readStoredTheme);

  const theme: ThemeId = userTheme ?? (isThemeId(dataDefault) ? dataDefault : FALLBACK_THEME);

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