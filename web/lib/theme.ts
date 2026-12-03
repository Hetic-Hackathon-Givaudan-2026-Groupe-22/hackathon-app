'use client';

import { useEffect, useState } from 'react';
import { CLE_THEME, lireTheme, type Theme } from './theme-script';

// Mode sombre ou clair (US-80), gardé dans le navigateur : le même sur tous
// les écrans et au retour, sur <html data-theme>
const abonnes = new Set<() => void>();

function appliquer(theme: Theme) {
  if (theme === 'clair') document.documentElement.dataset.theme = 'clair';
  else delete document.documentElement.dataset.theme;
}

export function changerTheme(theme: Theme) {
  try {
    localStorage.setItem(CLE_THEME, theme);
  } catch {
    // Navigation privée : le choix vaut pour la page ouverte
  }
  appliquer(theme);
  abonnes.forEach((f) => f());
}

export function useTheme(): Theme {
  // Lu après le montage : le serveur ne connaît pas le choix du navigateur
  const [theme, setTheme] = useState<Theme>('sombre');
  useEffect(() => {
    const lire = () =>
      setTheme(lireTheme(document.documentElement.dataset.theme ?? null));
    lire();
    abonnes.add(lire);
    return () => {
      abonnes.delete(lire);
    };
  }, []);
  return theme;
}
