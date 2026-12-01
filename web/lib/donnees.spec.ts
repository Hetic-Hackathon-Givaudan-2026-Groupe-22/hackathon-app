import { describe, expect, it } from 'vitest';
import { alimente, chipSource, EQUIPES, INTERNES } from './donnees';

describe('hub de données', () => {
  it('nomme chaque état de source', () => {
    expect(chipSource('connecte')).toEqual({ chip: 'go', cle: 'connecte' });
    expect(chipSource('a_connecter').chip).toBe('wait');
    expect(chipSource('indisponible').chip).toBe('off');
  });

  it('chaque équipe reçoit des sources connues', () => {
    const publiques = [
      'google_trends',
      'fred',
      'wikipedia',
      'open_food_facts',
      'japon_caa_mext',
      'reseaux_sociaux',
    ];
    const connues = new Set<string>([...publiques, ...INTERNES]);
    for (const e of EQUIPES)
      for (const s of e.entrees) expect(connues.has(s)).toBe(true);
  });

  it('dit quelles entrées alimentent une équipe', () => {
    const achats = EQUIPES.find((e) => e.cle === 'achats')!;
    expect(alimente(achats, 'fred')).toBe(true);
    expect(alimente(achats, 'google_trends')).toBe(false);
  });
});
