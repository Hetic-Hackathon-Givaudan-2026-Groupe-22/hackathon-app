import { describe, expect, it } from 'vitest';
import type { TendanceResume } from './api';
import {
  filtrer,
  nombreFiltresActifs,
  SANS_FILTRE,
  valeursDe,
} from './filtres';

const t = (
  slug: string,
  famille: TendanceResume['famille'],
  statut: TendanceResume['statut'],
  suivie = false,
): TendanceResume => ({
  slug,
  disponible: true,
  nom: slug,
  famille,
  statut,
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
  suivie,
});

const liste = [
  t('pistache', 'gourmand', 'signal_faible', true),
  t('dalgona', 'gourmand', 'eteint'),
  t('yuzu', 'fruite', 'signal_faible'),
  t('matcha', 'vert', 'signal_fort', true),
  t('fleur-oranger', null, null),
];

describe('filtrer (US-11)', () => {
  it('sans filtre, tout reste', () => {
    expect(filtrer(liste, SANS_FILTRE)).toHaveLength(5);
  });

  it('les filtres se cumulent', () => {
    const r = filtrer(liste, {
      ...SANS_FILTRE,
      famille: 'gourmand',
      statut: 'signal_faible',
    });
    expect(r.map((x) => x.slug)).toEqual(['pistache']);
  });

  it('« suivies seulement » garde les tendances suivies', () => {
    const r = filtrer(liste, { ...SANS_FILTRE, suiviesSeulement: true });
    expect(r.map((x) => x.slug)).toEqual(['pistache', 'matcha']);
  });

  it('compte les filtres actifs', () => {
    expect(nombreFiltresActifs(SANS_FILTRE)).toBe(0);
    expect(
      nombreFiltresActifs({
        famille: 'fruite',
        statut: '',
        suiviesSeulement: true,
      }),
    ).toBe(2);
  });

  it('propose les valeurs présentes, triées, sans doublon', () => {
    expect(valeursDe(liste, 'famille')).toEqual(['fruite', 'gourmand', 'vert']);
  });
});
