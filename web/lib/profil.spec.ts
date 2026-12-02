import { describe, expect, it } from 'vitest';
import { presentation } from './profil';

describe('presentation', () => {
  it('prénom, poste, division et région comme dans la maquette', () => {
    expect(
      presentation({
        nom: 'Constance Martin',
        metier: 'Consumer Insights',
        division: 'Taste & Wellbeing',
        region: 'Europe',
      }),
    ).toBe('Constance · Consumer Insights, Taste & Wellbeing Europe');
  });

  it('sans profil, le prénom seul', () => {
    expect(
      presentation({
        nom: 'Constance',
        metier: null,
        division: null,
        region: null,
      }),
    ).toBe('Constance');
  });
});
