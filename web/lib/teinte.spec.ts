import { afterEach, describe, expect, it, vi } from 'vitest';
import { teinte, teinteRvb } from './teinte';

const mode = (clair: boolean) =>
  vi.stubGlobal('document', {
    documentElement: { dataset: clair ? { theme: 'clair' } : {} },
  });

describe('teinte (US-80)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('mode sombre : les couleurs ne changent pas', () => {
    mode(false);
    expect(teinte('#E0E1E4')).toBe('#E0E1E4');
    expect(teinte('rgba(241,241,242,.7)')).toBe('rgba(241,241,242,.7)');
  });

  it('mode clair : texte foncé, fond clair, transparences inversées', () => {
    mode(true);
    expect(teinte('#E0E1E4')).toBe('#22252a');
    expect(teinte('#2B2D31')).toBe('#f4f4f2');
    expect(teinte('rgba(241,241,242,.7)')).toBe('rgba(27,29,33,.7)');
    expect(teinteRvb('43,45,49')).toBe('244,244,242');
  });

  it('les couleurs des familles et l’or ne changent pas', () => {
    mode(true);
    expect(teinte('#FFC93C')).toBe('#FFC93C');
    expect(teinte('rgba(246,195,94,.85)')).toBe('rgba(246,195,94,.85)');
  });
});
