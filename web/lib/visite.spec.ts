import { describe, expect, it } from 'vitest';
import { cheminVue, ETAPES, placerCarte, sommaire } from './visite';

describe('visite guidée', () => {
  it('18 étapes, de la bienvenue au plan', () => {
    expect(ETAPES).toHaveLength(18);
    expect(ETAPES[0].rubrique).toBe('bienvenue');
    expect(ETAPES.at(-1)?.rubrique).toBe('fin');
  });

  it('le sommaire compte les étapes de chaque rubrique', () => {
    expect(sommaire()).toEqual([
      { rubrique: 'tendances', debut: 1, n: 4 },
      { rubrique: 'analyse', debut: 5, n: 3 },
      { rubrique: 'traduction', debut: 8, n: 1 },
      { rubrique: 'verdict', debut: 9, n: 6 },
      { rubrique: 'plan', debut: 15, n: 2 },
    ]);
  });

  it('chaque vue a son chemin ; sans analyse, la liste des tendances', () => {
    expect(cheminVue('verdict', '12')).toBe('/analyses/12/verdict');
    expect(cheminVue('traduction', '12')).toBe('/analyses/12/constellation');
    expect(cheminVue('analyse', '12')).toBe('/analyses/12');
    expect(cheminVue('plan', null)).toBe('/tendances');
  });

  it('la carte se pose sous l’élément, sinon au-dessus', () => {
    const vue = { w: 1200, h: 800 };
    const carte = { w: 300, h: 200 };
    expect(placerCarte({ L: 100, T: 100, W: 200, H: 50 }, carte, vue)).toEqual({
      x: 100,
      y: 162,
    });
    expect(placerCarte({ L: 100, T: 500, W: 200, H: 250 }, carte, vue)).toEqual(
      { x: 100, y: 288 },
    );
  });
});
