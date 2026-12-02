import { describe, expect, it } from 'vitest';
import type { Analyse } from './analyse';
import { lienSource, lignesPrix, risquePrix } from './prix';

describe('risquePrix', () => {
  it('suit les seuils de la maquette', () => {
    expect(risquePrix(31)).toBe('eleve');
    expect(risquePrix(12.1)).toBe('moyen');
    expect(risquePrix(-3)).toBe('faible');
    expect(risquePrix(null)).toBeNull();
  });
});

describe('lignesPrix', () => {
  const chaine: Analyse['chaine'] = {
    notes: [],
    matieres: [],
    prix: [
      {
        nom: 'Pistache',
        detail: '',
        source: 'FRED WPU01190106',
        origine: 'États-Unis',
        valeurDebut: 214.3,
        valeurFin: 240.4,
        unite: 'indice PPI (BLS)',
        variationPct: 12.1,
        periode: '2025-09 → 2026-09',
      },
    ],
    substituts: [
      { matiere: 'Pistache', substitut: 'Amande', raison: '', prix: null },
    ],
  };

  it('met le prix de référence en tête, avec ses années', () => {
    const [ref, sub] = lignesPrix(chaine);
    expect(ref).toMatchObject({
      reference: true,
      origine: 'États-Unis',
      du: '2025-09',
      au: '2026-09',
      risque: 'moyen',
    });
    expect(sub).toMatchObject({
      matiere: 'Amande',
      substitut: true,
      fin: null,
    });
  });

  it('ne donne rien sans chaîne', () => {
    expect(lignesPrix(undefined)).toEqual([]);
  });
});

describe('lienSource', () => {
  it('relie une série FRED à sa page publique', () => {
    expect(lienSource('FRED WPU01190106')).toBe(
      'https://fred.stlouisfed.org/series/WPU01190106',
    );
  });
  it('laisse les autres sources sans lien', () => {
    expect(lienSource('Spike #14')).toBeNull();
    expect(lienSource(null)).toBeNull();
  });
});
