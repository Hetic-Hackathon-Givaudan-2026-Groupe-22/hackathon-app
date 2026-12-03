import { describe, expect, it } from 'vitest';
import { nomTraduit } from './noms';

describe('nomTraduit (US-79)', () => {
  it('pays, tendances, unités et agents en anglais', () => {
    expect(nomTraduit('Émirats arabes unis', 'en')).toBe(
      'United Arab Emirates',
    );
    expect(nomTraduit('Corée du Sud', 'en')).toBe('South Korea');
    expect(nomTraduit('Pistache', 'en')).toBe('Pistachio');
    expect(nomTraduit('indice PPI (BLS)', 'en')).toBe('PPI index (BLS)');
    expect(nomTraduit('Stratège', 'en')).toBe('Strategist');
  });

  it('rien à traduire en français, ni pour un nom inconnu', () => {
    expect(nomTraduit('Japon', 'fr')).toBeNull();
    expect(nomTraduit('Matcha', 'en')).toBeNull();
  });
});
