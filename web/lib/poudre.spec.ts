import { describe, expect, it } from 'vitest';
import {
  deplacerGrain,
  grainsVivants,
  Poudre,
  sourceOuverture,
  type Grain,
} from './poudre';

// Contexte 2D minimal : la poudre n'en lit rien, elle ne fait qu'y dessiner
const contexte = () =>
  new Proxy(
    {},
    { get: (_, p) => (p === 'globalCompositeOperation' ? '' : () => {}) },
  ) as unknown as CanvasRenderingContext2D;

const grain = (o: Partial<Grain> = {}): Grain => ({
  x: 0,
  y: 0,
  vx: 0,
  vy: 1,
  a: 0.9,
  r: 2,
  c: '1,2,3',
  ...o,
});

describe('Poudre', () => {
  it('émet n grains de la couleur demandée autour du point', () => {
    const p = new Poudre(contexte(), 100, 100, {}, () => 0.5);
    p.emettre(50, 40, '9,9,9', 3);
    expect(p.grains).toHaveLength(3);
    expect(p.grains[0]).toMatchObject({ x: 50, y: 40, c: '9,9,9', a: 0.9 });
  });

  it('ne garde que les derniers grains au-delà du maximum', () => {
    const p = new Poudre(contexte(), 100, 100, { max: 5 });
    p.emettre(0, 0, '1,1,1', 4);
    p.emettre(0, 0, '2,2,2', 4);
    expect(p.grains).toHaveLength(5);
    expect(p.grains.at(-1)?.c).toBe('2,2,2');
  });

  it('fait tomber les grains à chaque image', () => {
    const p = new Poudre(contexte(), 100, 100, {}, () => 0.5);
    p.emettre(50, 10, '1,1,1', 1);
    const y = p.grains[0].y;
    p.pas();
    expect(p.grains[0].y).toBeGreaterThan(y);
  });
});

describe('grainsVivants', () => {
  it('retire les grains transparents ou sortis du cadre', () => {
    const g = [
      grain(),
      grain({ a: 0.01 }),
      grain({ y: 120 }),
      grain({ y: -30 }),
    ];
    expect(grainsVivants(g, 100)).toEqual([g[0]]);
  });
});

describe('deplacerGrain', () => {
  it('estompe plus vite un grain sur un canvas effacé', () => {
    const a = grain();
    const b = grain();
    deplacerGrain(a, false);
    deplacerGrain(b, true);
    expect(b.a).toBeLessThan(a.a);
    expect(a.y).toBe(1);
  });
});

describe('sourceOuverture', () => {
  it('reste dans les marges de l’écran', () => {
    for (let acc = 0; acc < 20; acc += 0.37) {
      const [x, y] = sourceOuverture(acc, 1000, 800);
      expect(x).toBeGreaterThanOrEqual(60 - 1e-9);
      expect(x).toBeLessThanOrEqual(940 + 1e-9);
      expect(y).toBeGreaterThanOrEqual(64 - 1e-9);
      expect(y).toBeLessThanOrEqual(736 + 1e-9);
    }
  });
});
