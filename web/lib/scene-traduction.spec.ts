import { describe, expect, it } from 'vitest';
import { etapesTraduction, type DonneesTraduction } from './scene-traduction';

const base: DonneesTraduction = {
  nom: 'Sésame noir',
  famille: 'gourmand',
  eteinte: false,
  notes: ['sésame noir', 'noisette'],
  matieres: ['sésame · Inde', 'sésame · Myanmar', 'tahini'],
  substitut: 'sésame blanc',
  prix: {
    debut: '2,40',
    fin: '3,30',
    unite: '$/kg',
    variation: 38,
    reference: 'sésame · Inde',
  },
};

describe('etapesTraduction', () => {
  it('relie la tendance aux notes, les notes aux matières, les matières au prix', () => {
    const [un, deux, trois] = etapesTraduction(
      base,
      'sésame blanc · substitut',
    );
    expect(un).toEqual([
      ['TREND', 'sésame noir'],
      ['TREND', 'noisette'],
    ]);
    expect(deux).toContainEqual(['noisette', 'tahini']);
    expect(deux.at(-1)).toEqual(['sésame noir', 'sésame blanc · substitut', 1]);
    expect(trois).toHaveLength(3);
  });

  it('sans prix ni notes, rien ne s’allume au-delà de la tendance', () => {
    const [un, deux, trois] = etapesTraduction(
      { ...base, notes: [], prix: null },
      null,
    );
    expect(un).toEqual([]);
    expect(deux).toEqual([]);
    expect(trois).toEqual([]);
  });
});
