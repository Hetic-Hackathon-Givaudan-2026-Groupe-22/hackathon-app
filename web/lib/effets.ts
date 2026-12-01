// Effets plein écran du design Sillage (canvas fx de sillage.js) : la poudre
// se condense vers un bouton, puis des étincelles en jaillissent.

import { FAMILLES_POUDRE } from './poudre';

const PASTEL: Record<string, [number, number, number]> = {
  gourmand: [246, 195, 94],
  fruite: [244, 166, 183],
  vert: [142, 214, 184],
  floral: [169, 184, 245],
};
const VIF: Record<string, [number, number, number]> = {
  gourmand: [240, 160, 20],
  fruite: [236, 86, 128],
  vert: [30, 178, 124],
  floral: [96, 116, 242],
};

// Couleur d'un grain qui passe du pastel au vif, e de 0 à 1
export function melange(f: string, e: number): [number, number, number] {
  const a = PASTEL[f];
  const b = VIF[f];
  return a.map((v, j) => Math.round(v + (b[j] - v) * e)) as [
    number,
    number,
    number,
  ];
}

function preparer(c: HTMLCanvasElement) {
  const d = Math.min(globalThis.devicePixelRatio || 1, 2);
  const W = innerWidth;
  const H = innerHeight;
  c.width = W * d;
  c.height = H * d;
  const q = c.getContext('2d');
  q?.setTransform(d, 0, 0, d, 0, 0);
  return { q, W, H };
}

// 480 grains venus de tout l'écran se rassemblent en (tx, ty) en ms millisecondes
export function condenser(
  c: HTMLCanvasElement,
  tx: number,
  ty: number,
  ms: number,
  fin: () => void,
) {
  const { q, W, H } = preparer(c);
  if (!q) return fin();
  const G = Array.from({ length: 480 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: Math.random() * 3 + 1.2,
    f: FAMILLES_POUDRE[Math.floor(Math.random() * 4)],
    d: Math.random() * 0.35,
  }));
  const t0 = performance.now();
  const image = (now: number) => {
    const t = Math.min(1, (now - t0) / ms);
    q.clearRect(0, 0, W, H);
    for (const g of G) {
      const k = Math.max(0, Math.min(1, (t - g.d) / (1 - g.d)));
      const e = k * k * (3 - 2 * k);
      const X = g.x + (tx - g.x) * e;
      const Y = g.y + (ty - g.y) * e;
      q.fillStyle = `rgba(${melange(g.f, e).join(',')},${0.5 + 0.5 * e})`;
      q.beginPath();
      q.arc(X, Y, g.r * (1 - 0.4 * e), 0, 6.283);
      q.fill();
    }
    if (t < 1) requestAnimationFrame(image);
    else {
      q.clearRect(0, 0, W, H);
      fin();
    }
  };
  requestAnimationFrame(image);
}

// n étincelles vives jaillissent de (cx, cy) pendant ms millisecondes
export function etinceler(
  c: HTMLCanvasElement,
  cx: number,
  cy: number,
  n: number,
  ms: number,
) {
  const { q, W, H } = preparer(c);
  if (!q) return;
  const S = Array.from({ length: n }, () => {
    const a = Math.random() * 6.283;
    const sp = Math.random() * 5 + 1.5;
    return {
      x: cx,
      y: cy,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 1,
      r: Math.random() * 2.6 + 0.8,
      c: VIF[FAMILLES_POUDRE[Math.floor(Math.random() * 4)]].join(','),
    };
  });
  const t0 = performance.now();
  const image = (now: number) => {
    const t = (now - t0) / ms;
    q.clearRect(0, 0, W, H);
    if (t >= 1) return;
    for (const s of S) {
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.95;
      s.vy = s.vy * 0.95 + 0.06;
      q.fillStyle = `rgba(${s.c},${1 - t})`;
      q.beginPath();
      q.arc(s.x, s.y, s.r * (1 + 0.6 * Math.sin(now * 0.05 + s.x)), 0, 6.283);
      q.fill();
    }
    requestAnimationFrame(image);
  };
  requestAnimationFrame(image);
}

// Des comètes partent de « depart » vers chaque cible, l'une après l'autre ;
// touche(i) est appelé à l'arrivée de la i-ème, fin() quand tout est retombé
export function cometes(
  c: HTMLCanvasElement,
  depart: [number, number],
  cibles: [number, number][],
  touche: (i: number) => void,
  fin: () => void,
) {
  const { q, W, H } = preparer(c);
  if (!q || !cibles.length) return fin();
  const t0 = performance.now();
  const C = cibles.map(([tx, ty], i) => ({
    tx,
    ty,
    st: i * 140,
    col: VIF[FAMILLES_POUDRE[i % 4]].join(','),
    hit: false,
    tr: [] as [number, number][],
  }));
  const image = (now: number) => {
    q.clearRect(0, 0, W, H);
    let vivant = false;
    C.forEach((k, i) => {
      const t = Math.max(0, Math.min(1, (now - t0 - k.st) / 720));
      if (t < 1) vivant = true;
      if (t <= 0) return;
      const e = 1 - Math.pow(1 - t, 3);
      const mx = (depart[0] + k.tx) / 2;
      const my = Math.min(depart[1], k.ty) - 80;
      const u = 1 - e;
      const X = u * u * depart[0] + 2 * u * e * mx + e * e * k.tx;
      const Y = u * u * depart[1] + 2 * u * e * my + e * e * k.ty;
      k.tr.push([X, Y]);
      if (k.tr.length > 18) k.tr.shift();
      const fondu = t < 1 ? 1 : Math.max(0, 1 - (now - t0 - k.st - 720) / 300);
      if (fondu > 0) vivant = true;
      k.tr.forEach((p, j) => {
        const a = (j + 1) / k.tr.length;
        q.fillStyle = `rgba(${k.col},${a * 0.85 * fondu})`;
        q.beginPath();
        q.arc(p[0], p[1], 1 + a * 3, 0, 6.283);
        q.fill();
      });
      if (t >= 1 && !k.hit) {
        k.hit = true;
        touche(i);
      }
    });
    if (vivant) requestAnimationFrame(image);
    else {
      q.clearRect(0, 0, W, H);
      fin();
    }
  };
  requestAnimationFrame(image);
}
