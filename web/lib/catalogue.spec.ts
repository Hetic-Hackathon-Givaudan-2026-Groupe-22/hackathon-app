import { describe, expect, it } from 'vitest';
import type { TendanceResume } from './api';
import { aVenir, texteTrajet, trajet, villeDe } from './catalogue';

const pistache = {
  origine: { pays: 'JP', nomPays: 'Japon', ville: null },
  destinations: [
    { pays: 'AE', nomPays: 'Émirats arabes unis', ville: null },
    { pays: 'US', nomPays: 'États-Unis', ville: 'Los Angeles' },
    { pays: 'FR', nomPays: 'France', ville: null },
    { pays: 'KR', nomPays: 'Corée du Sud', ville: null },
  ],
  manquants: [{ champ: 'notes', raison: 'à fournir par Product' }],
} as unknown as TendanceResume;

describe('villeDe', () => {
  it('la ville donnée, sinon la ville principale du pays', () => {
    expect(villeDe({ pays: 'FR', nomPays: 'France', ville: null })).toBe(
      'Paris',
    );
    expect(
      villeDe({ pays: 'US', nomPays: 'États-Unis', ville: 'Los Angeles' }),
    ).toBe('Los Angeles');
  });
});

describe('trajet', () => {
  it('du premier marché aux suivants, pour le globe', () => {
    expect(trajet(pistache)).toEqual({
      depart: 'Tokyo',
      arrivees: ['Dubaï', 'Los Angeles', 'Paris', 'Séoul'],
    });
  });

  it('sans origine reçue, pas de trajet', () => {
    const t = { ...pistache, origine: null, destinations: [] };
    expect(trajet(t)).toEqual({ depart: null, arrivees: [] });
    expect(texteTrajet(t)).toBeNull();
  });
});

describe('texteTrajet', () => {
  it('les pays, limités aux premiers', () => {
    expect(texteTrajet(pistache, 2)).toBe(
      'Japon → Émirats arabes unis, États-Unis',
    );
  });
});

describe('aVenir', () => {
  it('un champ déclaré manquant, ou toute la tendance', () => {
    expect(aVenir(pistache, 'notes')).toBe(true);
    expect(aVenir(pistache, 'score')).toBe(false);
    expect(
      aVenir({ ...pistache, manquants: [{ champ: '*', raison: '' }] }, 'score'),
    ).toBe(true);
  });
});
