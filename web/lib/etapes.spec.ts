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
  it('donne les cinq étapes de la maquette, dans l’ordre (US-45)', () => {
    expect(etapes('/tendances').map((e) => e.cle)).toEqual([
      'etape_tendances',
      'etape_analyse',
      'etape_traduction',
      'etape_verdict',
      'etape_plan',
    ]);
  });

  it('grise les étapes 2 à 5 sans aucune analyse ouverte', () => {
    const e = etapes('/tendances/pistache');
    expect(e.map((x) => x.href)).toEqual([
      '/tendances',
      null,
      null,
      null,
      null,
    ]);
    expect(e[0].courante).toBe(true);
  });

  it('relie les étapes 2 à 5 à la dernière analyse ouverte (US-46)', () => {
    const e = etapes('/tendances', 'a9');
    expect(e.slice(1).map((x) => x.href)).toEqual([
      '/analyses/a9',
      '/analyses/a9/constellation',
      '/analyses/a9/verdict',
      '/analyses/a9/plan',
    ]);
    expect(e.find((x) => x.courante)?.cle).toBe('etape_tendances');
  });

  it("préfère l'analyse ouverte à la dernière gardée", () => {
    const e = etapes('/analyses/a1/verdict', 'a9');
    expect(e.slice(1).map((x) => x.href)).toEqual([
      '/analyses/a1',
      '/analyses/a1/constellation',
      '/analyses/a1/verdict',
      '/analyses/a1/plan',
    ]);
    expect(e.filter((x) => x.courante).map((x) => x.cle)).toEqual([
      'etape_verdict',
    ]);
  });

  it('marque Analyse comme courante sur la page de l’analyse', () => {
    const e = etapes('/analyses/a1');
    expect(e.find((x) => x.courante)?.cle).toBe('etape_analyse');
  });
});
