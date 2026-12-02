import { describe, expect, it } from 'vitest';
import { analyseOuverte, etapes } from './etapes';

describe('analyseOuverte', () => {
  it("lit l'identifiant dans le chemin d'une analyse", () => {
    expect(analyseOuverte('/analyses/a1')).toBe('a1');
    expect(analyseOuverte('/analyses/a1/verdict')).toBe('a1');
    expect(analyseOuverte('/tendances')).toBeNull();
  });
});

describe('etapes', () => {
  it('donne les six étapes du design, dans l’ordre', () => {
    expect(etapes('/tendances').map((e) => e.cle)).toEqual([
      'etape_sillages',
      'etape_agents',
      'etape_constellation',
      'etape_verdict',
      'etape_alerte',
      'etape_donnees',
    ]);
  });

  it('grise les étapes 2 à 5 hors d’une analyse', () => {
    const e = etapes('/tendances/pistache');
    expect(e.map((x) => x.href)).toEqual([
      '/tendances',
      null,
      null,
      null,
      null,
      '/donnees',
    ]);
    expect(e[0].courante).toBe(true);
  });

  it("relie les étapes 2 à 5 aux sous-routes de l'analyse ouverte", () => {
    const e = etapes('/analyses/a1/verdict');
    expect(e.slice(1, 5).map((x) => x.href)).toEqual([
      '/analyses/a1',
      '/analyses/a1/constellation',
      '/analyses/a1/verdict',
      '/analyses/a1/plan',
    ]);
    expect(e.filter((x) => x.courante).map((x) => x.cle)).toEqual([
      'etape_verdict',
    ]);
  });

  it('marque Agents comme courante sur la page de l’analyse', () => {
    const e = etapes('/analyses/a1');
    expect(e.find((x) => x.courante)?.cle).toBe('etape_agents');
  });
});
