import type { ThemeId } from '../hooks/useTheme';

interface ThemeToggleProps {
  theme: ThemeId;
  onToggle: () => void;
}

export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const isDark = theme === 'dark-terminal';
  return (
    <button
      type="button"
      className="btn"
      onClick={onToggle}
      aria-label={`Switch theme (currently ${theme})`}
      title={`Switch to ${isDark ? 'light-blueprint' : 'dark-terminal'}`}
    >
      {isDark ? '◐ light-blueprint' : '◑ dark-terminal'}
    </button>
  );
}