import { describe, expect, it } from 'vitest';
import { lireDerniere } from './derniere-analyse';

describe('lireDerniere', () => {
  it('relit la dernière analyse gardée', () => {
    expect(
      lireDerniere('{"id":"12","slug":"pistache","nom":"Pistache"}'),
    ).toEqual({ id: '12', slug: 'pistache', nom: 'Pistache' });
  });

  it('garde l’écran quitté, seulement s’il est celui d’une analyse (US-46)', () => {
    expect(
      lireDerniere(
        '{"id":"12","slug":"p","nom":"P","chemin":"/analyses/12/verdict"}',
      )?.chemin,
    ).toBe('/analyses/12/verdict');
    expect(
      lireDerniere('{"id":"12","slug":"p","nom":"P","chemin":"https://x.y"}')
        ?.chemin,
    ).toBeUndefined();
  });

  it('ignore une valeur absente, illisible ou incomplète', () => {
    expect(lireDerniere(null)).toBeNull();
    expect(lireDerniere('{')).toBeNull();
    expect(lireDerniere('{"id":"12"}')).toBeNull();
  });
});
