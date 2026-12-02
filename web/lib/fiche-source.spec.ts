import { describe, expect, it } from 'vitest';
import { ficheDePrix, ficheDeSource } from './fiche-source';

const lib = {
  evolution: 'Évolution',
  origine: 'Origine',
  periode: 'Période',
  type: 'Prix des marchés',
};

describe('ficheDePrix', () => {
  it('reprend le détail, l’origine, la période et le lien FRED', () => {
    const f = ficheDePrix(
      {
        nom: 'Pistache',
        detail: '214,3 → 240,4',
        source: 'FRED WPU01190106',
        origine: 'États-Unis',
        periode: '2025-09 → 2026-09',
      },
      lib,
    );
    expect(f.lignes).toEqual([
      ['Évolution', '214,3 → 240,4'],
      ['Origine', 'États-Unis'],
      ['Période', '2025-09 → 2026-09'],
    ]);
    expect(f.maj).toBe('2026-09');
    expect(f.documents[0].url).toBe(
      'https://fred.stlouisfed.org/series/WPU01190106',
    );
    expect(f.fiabilite).toBeNull();
  });
});

describe('ficheDeSource', () => {
  it('garde l’éditeur, la date et le lien de la source', () => {
    const f = ficheDeSource({
      titre: 'Article',
      editeur: 'Le Monde',
      date: '2026-10-01',
      url: 'https://exemple.org/a',
      verifiee: true,
    });
    expect(f.type).toBe('Le Monde');
    expect(f.documents).toHaveLength(1);
    expect(f.verifiee).toBe(true);
  });
});
