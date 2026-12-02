import { describe, expect, it } from 'vitest';
import type { TendanceResume } from './api';
import { basculer, classer, TRI_PAR_DEFAUT, trier } from './classement';

const t = (slug: string, o: Partial<TendanceResume> = {}): TendanceResume => ({
  slug,
  disponible: true,
  nom: slug,
  famille: null,
  statut: null,
  pourquoi: null,
  origine: null,
  destinations: [],
  prochains: [],
  dureeMois: null,
  nbPays: null,
  notes: null,
  matieres: null,
  score: null,
  miseAJour: null,
  demo: false,
  manquants: [],
  suivie: false,
  ...o,
});

const liste = [
  t('b', { score: 40, nbPays: 5 }),
  t('a', { score: 80, nbPays: 2 }),
  t('c', { score: 90, disponible: false }),
  t('d', { score: null, nbPays: 3 }),
];

describe('classer', () => {
  it('par priorité, les tendances non analysables en dernier', () => {
    expect([...classer(liste).entries()]).toEqual([
      ['a', 1],
      ['b', 2],
      ['d', 3],
      ['c', 4],
    ]);
  });
});

describe('trier', () => {
  const rangs = classer(liste);
  const slugs = (l: TendanceResume[]) => l.map((x) => x.slug);

  it('par priorité décroissante par défaut, puis par colonne, les inconnus en bas', () => {
    expect(slugs(trier(liste, rangs, TRI_PAR_DEFAUT))).toEqual([
      'a',
      'b',
      'd',
      'c',
    ]);
    expect(slugs(trier(liste, rangs, { cle: 'pays', sens: -1 }))).toEqual([
      'b',
      'd',
      'a',
      'c',
    ]);
  });

  it('un second clic inverse l’ordre', () => {
    const tri = basculer(TRI_PAR_DEFAUT, 'pays');
    expect(tri).toEqual({ cle: 'pays', sens: -1 });
    expect(basculer(tri, 'pays')).toEqual({ cle: 'pays', sens: 1 });
  });
});
