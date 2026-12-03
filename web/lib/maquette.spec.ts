import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  avecSerieLongue,
  mediane,
  pct,
  prevision,
  raison,
  recherches,
  sansCodeModele,
  valeurCritere,
  type ListeMaquette,
} from './maquette';

// La livraison de la Data (ia/maquette, v0.4.0)
const liste = JSON.parse(
  readFileSync(
    join(import.meta.dirname, '../../ia/maquette/maquette_donnees_v0.4.0.json'),
    'utf8',
  ),
) as ListeMaquette;
const de = (slug: string) => liste.tendances.find((t) => t.slug === slug)!;

describe('maquette v0.4.0', () => {
  it('médiane, valeurs absentes ignorées', () => {
    expect(mediane([3, null, 1, 2])).toBe(2);
    expect(mediane([1, 4])).toBe(2.5);
    expect(mediane([null])).toBeNull();
  });

  it('recherches sur 1, 3 et 6 mois, telles que la Data les calcule', () => {
    expect(recherches(de('pistache'))).toEqual([-5.9, 0.4, -16.7]);
  });

  it('prévision à 1, 3 et 6 mois : les mêmes chiffres que la maquette', () => {
    expect(prevision(de('pistache'))).toEqual([2.2, 26.7, 14]);
    expect(prevision(de('matcha'))).toEqual([-5.1, -1.1, 15.4]);
    expect(prevision(de('kombucha'))).toEqual([9.4, 52.2, 94.3]);
  });

  it('sans prévision, trois « — », rien d’inventé', () => {
    expect(prevision(de('dalgona'))).toEqual([null, null, null]);
    expect(pct(null)).toBe('—');
  });

  it('pourcentages signés à la française', () => {
    expect(pct(14.5)).toBe('+14,5 %');
    expect(pct(-16.7)).toBe('−16,7 %');
    expect(pct(0)).toBe('0 %');
    expect(pct(2.25, 'en')).toBe('+2.3 %');
  });

  it('la raison d’un manque vient de la Data', () => {
    expect(raison(de('pistache'), 'diffusion.prochainMarche')).toMatch(
      /Aucun modèle validé/,
    );
    expect(raison(de('pistache'), 'inconnu')).toBeNull();
  });

  it('le code de la prévision devient un libellé', () => {
    expect(valeurCritere('MAINTIEN_RELATIF_PROBABLE_6M')).toEqual({
      cle: 'mq_dec_maintien',
    });
    expect(valeurCritere('66/100')).toEqual({ texte: '66/100' });
  });
});

describe('sansCodeModele', () => {
  it('aucun code de modèle à l’écran', () => {
    expect(
      sansCodeModele(
        'Le modèle M2 V4.3 classe « tendance » avec un profil incertain.',
      ),
    ).toBe(
      'Le modèle « buzz ou durable » classe « tendance » avec un profil incertain.',
    );
    for (const t of liste.tendances)
      expect(sansCodeModele(t.pourquoi)).not.toMatch(/\bM[1-4]\b/);
  });
});

describe('avecSerieLongue', () => {
  it('la vraie série 2019-01 → 2026-10 vient en premier, les pays ensuite', () => {
    const c = avecSerieLongue(
      {
        slug: 'pistache',
        periodeMois: 24,
        dateFigee: null,
        pays: [{ code: 'FR', nomPays: 'France', points: [] }],
        phases: [],
        comparaison: null,
        avertissement: '',
      },
      de('pistache'),
      'Médiane des pays',
    );
    expect(c.pays.map((s) => s.code)).toEqual(['MED', 'FR']);
    expect(c.pays[0].points[0]).toEqual({ date: '2019-01', indice: 20 });
    expect(c.pays[0].points.at(-1)?.date).toBe('2026-10');
  });

  it('sans courbe du service, la série seule', () => {
    const c = avecSerieLongue(null, de('dalgona'), 'Médiane');
    expect(c.pays).toHaveLength(1);
    expect(c.pays[0].points.every((p) => p.indice !== null)).toBe(true);
  });
});

describe('raison en anglais (US-79)', () => {
  it('la raison d’un manque est traduite', () => {
    expect(raison(de('pistache'), 'diffusion.prochainMarche', 'en')).toMatch(
      /^No validated model/,
    );
  });
});
