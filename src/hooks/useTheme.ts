import { useEffect, useState } from 'react';

const KEY = 'kakeibo-theme';
export type ThemeMode = 'system' | 'light' | 'dark';

export function readThemeMode(): ThemeMode {
  try {
    const value = localStorage.getItem(KEY);
    if (value === 'light' || value === 'dark' || value === 'system') return value;
  } catch {
    /* Storage can be blocked. The system theme still works. */
  }
  return 'system';
}

export function applyTheme(mode: ThemeMode): void {
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const dark = mode === 'dark' || (mode === 'system' && systemDark);
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#171410' : '#f3eee4');
}

export function useTheme(): { mode: ThemeMode; setMode: (mode: ThemeMode) => void } {
  const [mode, setModeState] = useState<ThemeMode>(() => readThemeMode());

  useEffect(() => {
    applyTheme(mode);
    if (mode !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [mode]);

  const setMode = (next: ThemeMode) => {
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* Still apply it for this visit. */
    }
    setModeState(next);
  };

  return { mode, setMode };
}
