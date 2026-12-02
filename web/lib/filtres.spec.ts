import { describe, expect, it } from 'vitest';
import type { Lieu, TendanceResume } from './api';
import {
  compter,
  filtrer,
  nombreFiltresActifs,
  regionVisee,
  SANS_FILTRE,
  valeursDe,
} from './filtres';

const lieu = (pays: Lieu['pays']): Lieu => ({
  pays,
  nomPays: pays,
  ville: null,
});

const t = (slug: string, o: Partial<TendanceResume> = {}): TendanceResume => ({
  slug,
  disponible: true,
  nom: slug,
  famille: 'gourmand',
  statut: 'signal_faible',
  pourquoi: null,
  origine: lieu('JP'),
  destinations: [lieu('FR')],
  prochains: [],
  dureeMois: 12,
  nbPays: 2,
  notes: null,
  matieres: null,
  score: 50,
  miseAJour: null,
  demo: false,
  manquants: [],
  suivie: false,
  ...o,
});

const liste = [
  t('pistache'),
  t('matcha', { famille: 'vert', statut: 'signal_fort', origine: lieu('US') }),
  t('dalgona', { statut: 'eteint', dureeMois: 4, destinations: [lieu('KR')] }),
  t('yuzu', { famille: 'fruite', notes: ['zeste', 'agrume'] }),
  t('fleur-oranger', {
    famille: null,
    statut: null,
    origine: null,
    destinations: [],
    dureeMois: null,
  }),
];

const slugs = (l: TendanceResume[]) => l.map((x) => x.slug);

describe('filtrer (US-11)', () => {
  it('sans filtre, tout reste', () => {
    expect(filtrer(liste, SANS_FILTRE)).toHaveLength(5);
  });

  it('départ et arrivée par région des marchés', () => {
    expect(
      slugs(filtrer(liste, { ...SANS_FILTRE, depart: 'Amériques' })),
    ).toEqual(['matcha']);
    expect(slugs(filtrer(liste, { ...SANS_FILTRE, arrivee: 'Asie' }))).toEqual([
      'dalgona',
    ]);
  });

  it('les filtres se cumulent', () => {
    const r = filtrer(liste, {
      ...SANS_FILTRE,
      famille: 'gourmand',
      statut: 'eteint',
    });
    expect(slugs(r)).toEqual(['dalgona']);
  });

  it('durée : moins de 6 mois, ou 6 mois et plus ; inconnue exclue', () => {
    expect(slugs(filtrer(liste, { ...SANS_FILTRE, duree: 'courte' }))).toEqual([
      'dalgona',
    ]);
    expect(filtrer(liste, { ...SANS_FILTRE, duree: 'longue' })).toHaveLength(3);
  });

  it('note et matière seulement si la Data les a fournies', () => {
    expect(slugs(filtrer(liste, { ...SANS_FILTRE, note: 'zeste' }))).toEqual([
      'yuzu',
    ]);
    expect(filtrer(liste, { ...SANS_FILTRE, matiere: 'vanille' })).toEqual([]);
  });
});

describe('compter et valeurs proposées', () => {
  it('compte ce que donnerait chaque choix', () => {
    expect(compter(liste, SANS_FILTRE, 'famille', 'gourmand')).toBe(2);
  });

  it('valeurs triées, sans doublon ni valeur absente', () => {
    expect(valeursDe(liste, 'famille')).toEqual(['fruite', 'gourmand', 'vert']);
    expect(valeursDe(liste, 'note')).toEqual(['agrume', 'zeste']);
    expect(valeursDe(liste, 'matiere')).toEqual([]);
  });

  it('compte les filtres actifs', () => {
    expect(nombreFiltresActifs(SANS_FILTRE)).toBe(0);
    expect(
      nombreFiltresActifs({ ...SANS_FILTRE, depart: 'Asie', duree: 'courte' }),
    ).toBe(2);
  });

  it('le globe tourne vers la région choisie', () => {
    expect(regionVisee({ ...SANS_FILTRE, arrivee: 'Europe' })).toEqual([
      50, 10,
    ]);
    expect(regionVisee(SANS_FILTRE)).toBeNull();
  });
});
