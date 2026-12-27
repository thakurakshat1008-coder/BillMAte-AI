import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';
export type UiDensity = 'comfortable' | 'compact';

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  density: UiDensity;
  toggleTheme: () => void;
  setTheme: (theme: ThemePreference) => void;
  setDensity: (density: UiDensity) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>(() => {
    if (typeof window === 'undefined') return 'light';
    const stored = window.localStorage.getItem('billmate_theme');
    return stored === 'dark' || stored === 'system' ? stored : 'light';
  });

  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(getSystemTheme);

  const [density, setDensityState] = useState<UiDensity>(() => {
    if (typeof window === 'undefined') return 'comfortable';
    const stored = window.localStorage.getItem('billmate_density');
    return stored === 'compact' ? 'compact' : 'comfortable';
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme: 'light' | 'dark' = theme === 'system' ? systemTheme : theme;

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    window.localStorage.setItem('billmate_theme', theme);
  }, [theme, resolvedTheme]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.density = density;
    window.localStorage.setItem('billmate_density', density);
  }, [density]);

  const setTheme = (t: ThemePreference) => setThemeState(t);
  const setDensity = (d: UiDensity) => setDensityState(d);
  const toggleTheme = () => setThemeState((prev) => {
    const active = prev === 'system' ? systemTheme : prev;
    return active === 'dark' ? 'light' : 'dark';
  });

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, density, toggleTheme, setTheme, setDensity }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
