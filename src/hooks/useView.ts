import { useCallback, useEffect, useState } from 'react';

export const VIEWS = ['entry', 'week', 'month', 'wallet', 'more', 'history', 'reflect', 'setup', 'categories', 'settings'] as const;
export type View = (typeof VIEWS)[number];

export function parseView(hash: string): View {
  const value = hash.replace(/^#/, '');
  return (VIEWS as readonly string[]).includes(value) ? (value as View) : 'entry';
}

export function useView(): { view: View; go: (view: View) => void } {
  const [view, setView] = useState<View>(() => parseView(window.location.hash));

  useEffect(() => {
    const onHash = () => setView(parseView(window.location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = useCallback((next: View) => {
    const hash = `#${next}`;
    if (window.location.hash === hash) {
      setView(next);
      return;
    }
    window.location.hash = hash;
  }, []);

  return { view, go };
}
