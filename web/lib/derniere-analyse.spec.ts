import { describe, expect, it } from 'vitest';
import { lireDerniere } from './derniere-analyse';

describe('lireDerniere', () => {
  it('relit la dernière analyse gardée', () => {
    expect(
      lireDerniere('{"id":"12","slug":"pistache","nom":"Pistache"}'),
    ).toEqual({ id: '12', slug: 'pistache', nom: 'Pistache' });
  });

  it('ignore une valeur absente, illisible ou incomplète', () => {
    expect(lireDerniere(null)).toBeNull();
    expect(lireDerniere('{')).toBeNull();
    expect(lireDerniere('{"id":"12"}')).toBeNull();
  });
});
