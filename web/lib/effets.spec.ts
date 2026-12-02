import { describe, expect, it } from 'vitest';
import { melange } from './effets';

describe('melange', () => {
  it('passe du pastel au vif de la famille', () => {
    expect(melange('gourmand', 0)).toEqual([246, 195, 94]);
    expect(melange('gourmand', 1)).toEqual([240, 160, 20]);
    expect(melange('vert', 0.5)).toEqual([86, 196, 154]);
  });
});
