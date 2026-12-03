import { describe, expect, it } from 'vitest';
import type { Analyse } from './analyse';
import type { TendanceMaquette } from './maquette';
import { lienSource, lignesPrix, risquePrix } from './prix';

describe('risquePrix', () => {
  it('suit les seuils de la maquette', () => {
    expect(risquePrix(31)).toBe('eleve');
    expect(risquePrix(12.1)).toBe('eleve');
    expect(risquePrix(5)).toBe('moyen');
    expect(risquePrix(-3)).toBe('faible');
    expect(risquePrix(-15)).toBe('faible');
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
      risque: 'eleve',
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

  it('sans prix dans l’analyse, reprend les cours FRED de la Data', () => {
    const maquette = {
      prix: {
        matieres: [
          {
            nom: 'Cacao',
            origine: 'Marché mondial (ICCO)',
            valeurDebut: 5953.57,
            valeurFin: 5741.82,
            unite: 'USD / tonne',
            variationPct: -3.6,
            periode: '2025-10 → 2026-10',
            serieFred: 'PCOCOUSDM',
            source: {
              titre: 'FRED PCOCOUSDM',
              editeur: 'FRED',
              url: '',
              date: '',
            },
          },
        ],
      },
    } as unknown as TendanceMaquette;
    const [l] = lignesPrix(undefined, maquette);
    expect(l).toMatchObject({
      matiere: 'Cacao',
      variation: -3.6,
      risque: 'faible',
      du: '2025-10',
      au: '2026-10',
      source: 'FRED PCOCOUSDM',
      reference: true,
    });
    expect(lienSource(l.source)).toBe(
      'https://fred.stlouisfed.org/series/PCOCOUSDM',
    );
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
