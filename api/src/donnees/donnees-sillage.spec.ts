import { cleCourbe } from './donnees-sillage.service.js';

describe('cleCourbe', () => {
  it('une copie par combinaison de paramètres', () => {
    expect(cleCourbe('pistache', { periodeMois: 24, comparer: true })).toBe(
      'courbe:pistache:24::true',
    );
    expect(
      cleCourbe('pistache', {
        periodeMois: 12,
        dateFigee: '2023-12-31',
        comparer: true,
      }),
    ).toBe('courbe:pistache:12:2023-12-31:true');
  });
});
