import { teinte, teinteRvb } from './teinte';
// Poudre du design Sillage : des grains aux couleurs des familles d'arômes,
// qui tombent et s'estompent sur un canvas (repris de sillage.js, canevas « Sillage »)

// Couleurs RVB des familles, comme dans le design
export const FAMILLES_RVB = {
  gourmand: '246,195,94',
  fruite: '244,166,183',
  vert: '142,214,184',
  floral: '169,184,245',
  eteint: '201,204,214',
} as const;

export const FAMILLES_POUDRE = [
  'gourmand',
  'fruite',
  'vert',
  'floral',
] as const;

export type Grain = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  r: number;
  c: string;
  // Poussée donnée par le pointeur, amortie à chaque image
  px?: number;
  py?: number;
};

export type OptionsPoudre = {
  // Opacité du voile graphite posé à chaque image : plus il est fort, plus la trace est courte
  fade?: number;
  max?: number;
  // true : le canvas est effacé à chaque image au lieu d'être voilé
  clear?: boolean;
  // Toutes les n images, nettoie les gris résiduels du voile
  clean?: number;
  // Rayon des grains, entre rmin et rmin + rmax
  rmax?: number;
  rmin?: number;
  // Estompe de chaque grain par image (sinon 0,97 effacé, 0,985 voilé)
  decay?: number;
};

// Taille du canvas calée sur sa taille affichée, en pixels physiques (×2 au plus)
export function ajusterCanvas(c: HTMLCanvasElement): {
  w: number;
  h: number;
} | null {
  const r = c.getBoundingClientRect();
  const d = Math.min(globalThis.devicePixelRatio || 1, 2);
  if (!r.width) return null;
  c.width = r.width * d;
  c.height = r.height * d;
  c.getContext('2d')?.setTransform(d, 0, 0, d, 0, 0);
  return { w: r.width, h: r.height };
}

// Moteur « Powder » de la maquette finale (kit/prototype-html/sillage.html)
export class Poudre {
  grains: Grain[] = [];
  private frais = true;
  private k = 0;
  private readonly fade: number;
  private readonly max: number;
  private readonly clear: boolean;
  private readonly clean: number;
  private readonly rmax: number;
  private readonly rmin: number;
  private readonly decay: number | undefined;

  constructor(
    private readonly x: CanvasRenderingContext2D,
    public w: number,
    public h: number,
    o: OptionsPoudre = {},
    private readonly hasard: () => number = Math.random,
  ) {
    this.fade = o.fade ?? 0.08;
    this.max = o.max ?? 2200;
    this.clear = o.clear ?? false;
    this.clean = o.clean ?? 0;
    this.rmax = o.rmax ?? 3;
    this.rmin = o.rmin ?? 1;
    this.decay = o.decay;
  }

  emettre(
    x: number,
    y: number,
    rgb: string,
    n: number,
    sp = 14,
    chute = 1,
  ): void {
    const h = this.hasard;
    for (let i = 0; i < n; i++)
      this.grains.push({
        x: x + (h() - 0.5) * sp,
        y: y + (h() - 0.5) * sp * 0.4,
        vx: (h() - 0.5) * 0.6,
        vy: chute * (h() * 0.8 + 0.2),
        a: 0.9,
        r: h() * this.rmax + this.rmin,
        c: rgb,
      });
    if (this.grains.length > this.max)
      this.grains.splice(0, this.grains.length - this.max);
  }

  // Une image : voile graphite (ou effacement), puis grains en mélange « lighter »
  pas(): void {
    const { x, w, h } = this;
    if (!w) return;
    if (this.clear) x.clearRect(0, 0, w, h);
    else {
      if (this.frais) {
        x.fillStyle = teinte('#2B2D31');
        x.fillRect(0, 0, w, h);
        this.frais = false;
      }
      x.globalCompositeOperation = 'source-over';
      x.fillStyle = `rgba(${teinteRvb('43,45,49')},${this.fade})`;
      x.fillRect(0, 0, w, h);
      if (this.clean) {
        this.k++;
        if (this.k % this.clean === 0) {
          x.globalCompositeOperation = 'lighter';
          x.fillStyle = 'rgb(1,1,1)';
          x.fillRect(0, 0, w, h);
        }
      }
    }
    x.globalCompositeOperation = this.clear ? 'source-over' : 'lighter';
    this.grains = grainsVivants(this.grains, h);
    for (const p of this.grains) {
      deplacerGrain(p, this.clear, this.decay);
      x.fillStyle = `rgba(${p.c},${p.a})`;
      x.beginPath();
      x.arc(p.x, p.y, p.r, 0, 6.283);
      x.fill();
    }
    x.globalCompositeOperation = 'source-over';
  }
}

// Un grain reste tant qu'il est visible et dans le cadre
export function grainsVivants(grains: Grain[], h: number): Grain[] {
  return grains.filter((p) => p.a > 0.03 && p.y < h + 6 && p.y > -20);
}

export function deplacerGrain(p: Grain, efface: boolean, decay?: number): void {
  p.x += p.vx;
  p.y += p.vy;
  p.vy *= 0.985;
  p.a *= decay ?? (efface ? 0.97 : 0.985);
}

// Point d'où tombe la poudre à l'ouverture : une courbe de Lissajous qui
// parcourt presque tout l'écran
export function sourceOuverture(
  acc: number,
  w: number,
  h: number,
): [number, number] {
  return [
    w * (0.06 + 0.88 * (0.5 + 0.5 * Math.sin(acc))),
    h * (0.08 + 0.84 * (0.5 + 0.5 * Math.sin(acc * 1.43 + 1.1))),
  ];
}
