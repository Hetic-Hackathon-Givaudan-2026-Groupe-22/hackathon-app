import { describe, expect, it } from 'vitest';
import { lireTheme, SCRIPT_THEME } from './theme-script';

describe('thème (US-80)', () => {
  it('sombre par défaut, clair seulement si choisi', () => {
    expect(lireTheme(null)).toBe('sombre');
    expect(lireTheme('autre')).toBe('sombre');
    expect(lireTheme('clair')).toBe('clair');
  });

  it('le script d’avant affichage lit le même choix', () => {
    expect(SCRIPT_THEME).toContain("localStorage.getItem('sillage.theme')");
  });
});
