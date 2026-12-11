import { useTheme } from '../context/ThemeContext';

interface ThemeToggleProps {
  variant?: 'surface' | 'navy';
}

export function ThemeToggle({ variant = 'surface' }: ThemeToggleProps) {
  const { isDark, toggleTheme } = useTheme();

  const baseClass =
    variant === 'navy'
      ? 'border-white/20 text-white hover:bg-white/10'
      : 'border-border-strong bg-surface text-secondary-text hover:text-deep-navy hover:border-primary/40';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-pressed={isDark}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`inline-flex items-center justify-center w-9 h-9 rounded-md border transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${baseClass}`}
    >
      <span
        className="material-symbols-outlined text-[18px] transition-transform duration-state-change"
        aria-hidden="true"
      >
        {isDark ? 'light_mode' : 'dark_mode'}
      </span>
    </button>
  );
}
