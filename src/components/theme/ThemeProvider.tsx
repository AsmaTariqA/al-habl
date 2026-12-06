'use client';

import { createContext, useContext, useSyncExternalStore } from 'react';
import { THEME_COLORS } from '@/lib/pwa';

export type Theme = 'dark' | 'light';

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const THEME_STORAGE_KEY = 'al-habl-theme';
const CHANGE_EVENT = 'al-habl-theme-change';

/**
 * Runs in <head> before first paint (see app/layout.tsx), so the stored theme is applied
 * before anything renders: no light flash for dark-mode users.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');if(t!=='light'&&t!=='dark')t='dark';var h=document.documentElement;h.classList.remove('theme-dark','theme-light');h.classList.add('theme-'+t);h.style.colorScheme=t;var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',t==='light'?'${THEME_COLORS.light}':'${THEME_COLORS.dark}')}catch(e){document.documentElement.classList.add('theme-dark')}})()`;

/** The <html> class is the single source of truth; React only reads it. */
function readTheme(): Theme {
  return document.documentElement.classList.contains('theme-light') ? 'light' : 'dark';
}

function applyTheme(theme: Theme) {
  const html = document.documentElement;
  html.classList.remove('theme-dark', 'theme-light');
  html.classList.add(`theme-${theme}`);
  html.style.colorScheme = theme;
  // the installed app's status bar follows the page colour
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* private mode: the class still applies for this visit */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  // another tab changed the theme
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY && (e.newValue === 'light' || e.newValue === 'dark')) applyTheme(e.newValue);
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Server snapshot is 'dark'; React reconciles to the real class after hydration without a mismatch error.
  const theme = useSyncExternalStore<Theme>(subscribe, readTheme, () => 'dark');
  const toggleTheme = () => applyTheme(readTheme() === 'dark' ? 'light' : 'dark');

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
}
