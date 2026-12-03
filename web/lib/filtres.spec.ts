import { describe, expect, it } from 'vitest';
import type { Lieu, TendanceResume } from './api';
import {
  compter,
  filtrer,
  nombreFiltresActifs,
  regionVisee,
  SANS_FILTRE,
  anneeDebut,
  paysDe,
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

describe('filtres pays et date de début (US-59)', () => {
  const a = t('a', {
    origine: lieu('US'),
    destinations: [lieu('KR')],
    miseAJour: '2026-10-31',
    dureeMois: 10,
  });
  const b = t('b', { miseAJour: '2026-10-31', dureeMois: 30 });

  it('garde les tendances qui touchent le pays', () => {
    expect(slugs(filtrer([a, b], { ...SANS_FILTRE, pays: 'KR' }))).toEqual([
      'a',
    ]);
    expect(paysDe(a)).toEqual(['US', 'KR']);
  });

  it('date le premier signal par la durée, et propose les années connues', () => {
    expect(anneeDebut(a)).toBe('2025');
    expect(anneeDebut(b)).toBe('2024');
    expect(anneeDebut(t('c'))).toBeNull();
    expect(valeursDe([a, b], 'debut')).toEqual(['2025', '2024']);
    expect(slugs(filtrer([a, b], { ...SANS_FILTRE, debut: '2024' }))).toEqual([
      'b',
    ]);
  });
});

describe('intensité, localisation et famille (US-81)', () => {
  const liste = [
    t('fort', { score: 76, origine: lieu('US'), famille: 'vert' }),
    t('moyen', { score: 66, origine: lieu('JP') }),
    t('faible', { score: 43, origine: lieu('AE') }),
    t('sans', { score: null, origine: lieu('JP') }),
  ];

  it('intensité selon les seuils de la règle, sans score exclue', () => {
    const slugs = (f: Partial<typeof SANS_FILTRE>) =>
      filtrer(liste, { ...SANS_FILTRE, ...f }).map((x) => x.slug);
    expect(slugs({ intensite: 'fort' })).toEqual(['fort']);
    expect(slugs({ intensite: 'moyen' })).toEqual(['moyen']);
    expect(slugs({ intensite: 'faible' })).toEqual(['faible']);
  });

  it('localisation : le pays d’où vient la tendance, cumulée aux autres', () => {
    expect(
      filtrer(liste, { ...SANS_FILTRE, origine: 'JP', intensite: 'moyen' }),
    ).toHaveLength(1);
    expect(valeursDe(liste, 'origine')).toEqual(['AE', 'JP', 'US']);
    expect(regionVisee({ ...SANS_FILTRE, origine: 'US' })).toEqual([38, -95]);
  });
});
