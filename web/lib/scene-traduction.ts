import { FAMILLES_RVB, Poudre } from './poudre';
import { risquePrix } from './prix';
import { teinte, teinteOr, teinteRvb } from './teinte';

// Scène « Traduction olfactive » de la maquette finale (canvas c-const et
// c-const-p de kit/prototype-html/sillage.html, lecture détaillée) : les agents
// parcourent le référentiel, la tendance allume ses notes, les notes désignent
// les matières, les matières portent le prix. Portée telle quelle ; seules les
// données viennent de l'analyse (ADR 0017) : sans prix, la carte « ? » reste.

export type DonneesTraduction = {
  nom: string;
  // Famille d'arômes de la tendance ; null : pas de famille (« À venir »)
  famille: keyof typeof FAMILLES_RVB | null;
  eteinte: boolean;
  notes: string[];
  matieres: string[];
  substitut: string | null;
  prix: {
    debut: string;
    fin: string;
    unite: string;
    variation: number | null;
    reference: string;
  } | null;
};

export type TextesTraduction = {
  colonnes: [string, string][];
  familles: Record<string, string>;
  // Sous-titre de la pastille : « tendance · gourmand »
  sousTitre: string;
  risque: { eleve: string; moyen: string; faible: string };
  // « le kilo, en un an (+38 %) »
  surUnAn: (variation: string) => string;
  reference: (matiere: string) => string;
  voirPrix: string;
  parcourt: string;
  substitut: string;
  // Notes et matières du référentiel qui défilent pendant le balayage
  defileNotes: string[];
  defileMatieres: string[];
};

export type SceneTraduction = {
  // Taille affichée du canvas, et hauteur de la boîte à donner avant (px)
  taille: (w: number, h: number) => void;
  hauteur: () => number;
  rejouer: () => void;
  image: (now: number) => void;
  // La carte prix, pour le clic et le survol
  carte: () => { x: number; y: number; w: number; h: number } | null;
  survol: (actif: boolean) => void;
  fin: () => void;
};

type Point = { x: number; y: number };
type Lien = [string, string, 1?];

const COLX = [0.1, 0.36, 0.64, 0.88];
const SCAN_D = 1100;
const TOUTES = ['gourmand', 'fruite', 'vert', 'floral'] as const;

function rr(
  x: CanvasRenderingContext2D,
  X: number,
  Y: number,
  w: number,
  h: number,
  r: number,
) {
  x.beginPath();
  if (x.roundRect) x.roundRect(X, Y, w, h, r);
  else x.rect(X, Y, w, h);
}

// Courbe de Bézier horizontale entre deux points, au temps t
function bez(a: number[], b: number[], t: number): [number, number] {
  const dx = (b[0] - a[0]) * 0.5;
  const u = 1 - t;
  const c1 = [a[0] + dx, a[1]];
  const c2 = [b[0] - dx, b[1]];
  return [
    u * u * u * a[0] +
      3 * u * u * t * c1[0] +
      3 * u * t * t * c2[0] +
      t * t * t * b[0],
    u * u * u * a[1] +
      3 * u * u * t * c1[1] +
      3 * u * t * t * c2[1] +
      t * t * t * b[1],
  ];
}

// Les liens de chaque étape : tendance → notes, notes → matières (le
// substitut en pointillés), matières → prix
export function etapesTraduction(
  d: DonneesTraduction,
  sub: string | null,
): Lien[][] {
  const n = d.notes;
  const m = d.matieres;
  const deux: Lien[] = [];
  if (n.length) {
    m.forEach((mat, i) => deux.push([n[Math.min(i, n.length - 1)], mat]));
    if (sub) deux.push([n[0], sub, 1]);
  }
  return [
    n.map((note): Lien => ['TREND', note]),
    deux,
    d.prix ? m.map((mat): Lien => [mat, 'PRICE']) : [],
  ];
}

export function creerSceneTraduction(
  x: CanvasRenderingContext2D,
  xp: CanvasRenderingContext2D,
  d: DonneesTraduction,
  textes: TextesTraduction,
  reduit: boolean,
  surEtape: (k: number) => void,
): SceneTraduction {
  const fam = d.famille ?? 'gourmand';
  const rvb = (k: string) =>
    FAMILLES_RVB[k as keyof typeof FAMILLES_RVB] ?? FAMILLES_RVB.eteint;
  const sub = d.substitut ? `${d.substitut} · ${textes.substitut}` : null;
  const FAMS: [string, string, string[]][] = [
    [fam, textes.familles[fam] ?? '', d.notes.slice()],
  ];
  const MATS = d.matieres.concat(sub ? [sub] : []);
  const STAGES = etapesTraduction(d, sub);
  const lit = new Set<string>();
  let W = 0;
  let H = 0;
  let P: Poudre | null = null;
  let timers: ReturnType<typeof setTimeout>[] = [];
  let anim: { j: number; t: number } | null = null;
  let stage = 0;
  let scanT0 = 0;
  let prH = false;
  let carte: { x: number; y: number; w: number; h: number } | null = null;
  let L: {
    notes: Record<string, Point & { fam: string }>;
    mats: Record<string, Point>;
    fam: Record<string, Point & { name: string }>;
    trend: Point;
    price: Point;
  } | null = null;

  function layoutRead() {
    const l: NonNullable<typeof L> = {
      notes: {},
      mats: {},
      fam: {},
      trend: { x: 0, y: 0 },
      price: { x: 0, y: 0 },
    };
    const top = 96;
    const bottom = H - 26;
    const nrows = FAMS.reduce((a, f) => a + f[2].length, 0) + FAMS.length * 1.3;
    const rh = Math.min(40, (bottom - top) / nrows);
    let y = top + (bottom - top - rh * nrows) / 2;
    const nx = COLX[1] * W - 60;
    FAMS.forEach(([k, name, ns]) => {
      l.fam[k] = { x: nx - 8, y: y + rh * 0.55, name };
      y += rh * 1.3;
      ns.forEach((n) => {
        l.notes[n] = { x: nx, y, fam: k };
        y += rh;
      });
    });
    const mh = Math.min(48, (bottom - top) / Math.max(1, MATS.length));
    const mx = COLX[2] * W - 70;
    const m0 = top + (bottom - top - mh * MATS.length) / 2;
    MATS.forEach((m, i) => (l.mats[m] = { x: mx, y: m0 + mh * (i + 0.5) }));
    l.trend = { x: COLX[0] * W, y: (top + bottom) / 2 };
    l.price = { x: COLX[3] * W, y: (top + bottom) / 2 };
    L = l;
  }

  function pt(n: string, side: 'out' | 'in'): [number, number] {
    const l = L!;
    if (n === 'TREND') return [l.trend.x + 70, l.trend.y];
    if (n === 'PRICE') return [l.price.x - 86, l.price.y];
    if (l.notes[n])
      return side === 'out'
        ? [l.notes[n].x + 118, l.notes[n].y]
        : [l.notes[n].x - 8, l.notes[n].y];
    const m = l.mats[n] ?? { x: 0, y: 0 };
    return side === 'out' ? [m.x + 150, m.y] : [m.x - 9, m.y];
  }

  function curve(
    a: number[],
    b: number[],
    t: number,
    stroke: string,
    w: number,
    dash?: 1,
  ) {
    x.beginPath();
    for (let s = 0; s <= t + 1e-6; s += 0.02) {
      const [px, py] = bez(a, b, Math.min(s, t));
      if (s) x.lineTo(px, py);
      else x.moveTo(px, py);
    }
    x.setLineDash(dash ? [4, 5] : []);
    x.strokeStyle = stroke;
    x.lineWidth = w;
    x.stroke();
    x.setLineDash([]);
  }

  function edges() {
    for (let j = 0; j < stage; j++)
      STAGES[j].forEach(([a, b, dsh]) =>
        curve(
          pt(a, 'out'),
          pt(b, 'in'),
          1,
          teinte('rgba(241,241,242,.7)'),
          1.6,
          dsh,
        ),
      );
    if (anim) {
      anim.t += reduit ? 1 : 0.014;
      const t = Math.min(1, anim.t);
      STAGES[anim.j].forEach(([a, b, dsh]) => {
        const A = pt(a, 'out');
        const B = pt(b, 'in');
        curve(A, B, t, teinte('rgba(241,241,242,.75)'), 1.6, dsh);
        const [hx, hy] = bez(A, B, t);
        P?.emettre(hx, hy, FAMILLES_RVB.gourmand, 2, 8, 0.5);
      });
      if (anim.t >= 1) {
        STAGES[anim.j].forEach((e) => lit.add(e[1]));
        anim = null;
        stage++;
      }
    }
  }

  function priceCard(px: number, py: number) {
    if (d.prix) {
      const v = d.prix.variation;
      x.fillStyle = teinte('#432314');
      rr(x, px - 86, py - 50, 172, 122, 14);
      x.fill();
      x.strokeStyle = prH ? '#FFC93C' : 'rgba(255,201,60,.55)';
      x.lineWidth = prH ? 3 : 1;
      x.stroke();
      x.fillStyle = teinte('#EAAC9A');
      x.font = '700 10.5px "IBM Plex Mono",monospace';
      // Seuils du contrat maquette v0.4.0 : +10 % élevé, +3 % moyen
      x.fillText(textes.risque[risquePrix(v) ?? 'faible'], px - 72, py - 28);
      x.font = '800 21px Figtree,sans-serif';
      x.fillText(`${d.prix.debut} → ${d.prix.fin}`, px - 72, py + 2, 150);
      x.font = '600 12.5px Figtree,sans-serif';
      x.fillText(
        textes.surUnAn(v === null ? '' : `${v >= 0 ? '+' : ''}${v} %`),
        px - 72,
        py + 22,
        150,
      );
      x.font = '11px Figtree,sans-serif';
      x.fillText(textes.reference(d.prix.reference), px - 72, py + 38, 150);
      x.fillStyle = teinteOr();
      x.font = '700 11px Figtree,sans-serif';
      x.fillText(textes.voirPrix, px - 72, py + 60, 150);
      carte = { x: px - 86, y: py - 50, w: 172, h: 122 };
    } else {
      carte = null;
      x.setLineDash([5, 5]);
      x.strokeStyle = teinte('#4A4D55');
      x.lineWidth = 1.4;
      rr(x, px - 86, py - 50, 172, 100, 14);
      x.stroke();
      x.setLineDash([]);
      x.fillStyle = teinte('#A8ACB3');
      x.font = '800 28px Figtree,sans-serif';
      x.textAlign = 'center';
      x.fillText('?', px, py + 10);
      x.textAlign = 'left';
    }
  }

  function trendPill(tx: number, ty: number) {
    x.fillStyle = teinte('#E0E1E4');
    rr(x, tx - 70, ty - 24, 140, 48, 24);
    x.fill();
    x.fillStyle = teinte('#2B2D31');
    x.font = '800 16px Figtree,sans-serif';
    x.textAlign = 'center';
    x.fillText(d.nom, tx, ty + 2, 128);
    x.font = '600 11px Figtree,sans-serif';
    x.fillStyle = `rgb(${FAMILLES_RVB.gourmand})`;
    x.fillText(textes.sousTitre, tx, ty + 16, 128);
    x.textAlign = 'left';
  }

  function startStages() {
    STAGES.forEach((_, j) =>
      timers.push(
        setTimeout(
          () => {
            anim = { j, t: 0 };
            surEtape(j + 1);
          },
          reduit ? 20 * (j + 1) : SCAN_D + 300 + j * 1000,
        ),
      ),
    );
  }

  function reading(now: number) {
    const l = L!;
    textes.colonnes.forEach(([t, s], i) => {
      const cx = COLX[i] * W;
      const on = i <= stage;
      x.fillStyle = on ? teinte('#E0E1E4') : teinte('#50545C');
      x.beginPath();
      x.arc(cx - 62, 34, 11, 0, 6.283);
      x.fill();
      x.fillStyle = teinte('#2B2D31');
      x.font = '800 12px Figtree,sans-serif';
      x.textAlign = 'center';
      x.fillText(String(i + 1), cx - 62, 38);
      x.textAlign = 'left';
      x.fillStyle = on ? teinte('#E0E1E4') : teinte('#A8ACB3');
      x.font = '800 15px Figtree,sans-serif';
      x.fillText(t, cx - 44, 32);
      x.fillStyle = teinte('#A8ACB3');
      x.font = '12px Figtree,sans-serif';
      x.fillText(s, cx - 44, 49);
    });
    x.strokeStyle = teinte('#36393E');
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(16, 66);
    x.lineTo(W - 16, 66);
    x.stroke();
    if (!scanT0) {
      scanT0 = now;
      startStages();
    }
    const sp = reduit ? 1 : Math.min(1, (now - scanT0) / SCAN_D);
    const se = 1 - Math.pow(1 - sp, 3);
    const scanning = sp < 1;
    const nKeys = Object.keys(l.notes);
    const rhN =
      nKeys.length > 1 ? l.notes[nKeys[1]].y - l.notes[nKeys[0]].y : 20;
    const mKeys = Object.keys(l.mats);
    const rhM = mKeys.length > 1 ? l.mats[mKeys[1]].y - l.mats[mKeys[0]].y : 40;
    const SN = textes.defileNotes;
    const SM = textes.defileMatieres;
    const offN = (1 - se) * SN.length * rhN;
    const offM = (1 - se) * SM.length * rhM;
    if (!scanning)
      FAMS.forEach(([k]) =>
        curve(
          [l.trend.x + 70, l.trend.y],
          [l.fam[k].x - 6, l.fam[k].y],
          1,
          `rgba(${rvb(k)},${0.45 * Math.min(1, (now - scanT0 - SCAN_D) / 500)})`,
          1.2,
        ),
      );
    edges();
    P?.pas();
    trendPill(l.trend.x, l.trend.y);
    x.save();
    x.beginPath();
    x.rect(0, 70, COLX[3] * W - 100, H - 70);
    x.clip();
    if (scanning) {
      const n0 = l.notes[nKeys[0]] ?? { x: COLX[1] * W - 60, y: H / 2 };
      const m0 = l.mats[mKeys[0]] ?? { x: COLX[2] * W - 70, y: H / 2 };
      const yFam = l.fam[FAMS[0][0]]?.y ?? H / 2;
      x.globalAlpha = 0.85;
      SN.forEach((n, k) => {
        const yy = yFam - rhN * 1.1 - (SN.length - 1 - k) * rhN + offN;
        if (yy < 60 || yy > H) return;
        x.beginPath();
        x.arc(n0.x, yy, 4, 0, 6.283);
        x.fillStyle = `rgba(${rvb(TOUTES[k % 4])},.7)`;
        x.fill();
        x.fillStyle = teinte('#9599A2');
        x.font = '12px Figtree,sans-serif';
        x.fillText(n, n0.x + 13, yy + 4);
      });
      SM.forEach((m, k) => {
        const yy = m0.y - (SM.length - k) * rhM + offM;
        if (yy < 60 || yy > H) return;
        x.strokeStyle = teinte('#51555D');
        x.lineWidth = 1;
        x.strokeRect(m0.x - 5, yy - 5, 10, 10);
        x.fillStyle = teinte('#9599A2');
        x.font = '12px Figtree,sans-serif';
        x.fillText(m, m0.x + 13, yy + 4);
      });
      x.globalAlpha = 1;
      x.fillStyle = teinte('#D8DADD');
      x.font = '600 12.5px Figtree,sans-serif';
      x.fillText(textes.parcourt, COLX[1] * W - 60, H - 12);
    }
    x.translate(0, offN);
    FAMS.forEach(([k]) => {
      const f = l.fam[k];
      x.fillStyle = `rgb(${rvb(k)})`;
      x.beginPath();
      x.arc(f.x - 6, f.y - 4, 4, 0, 6.283);
      x.fill();
      x.fillStyle = teinte('#A8ACB3');
      x.font = '700 10.5px "IBM Plex Mono",monospace';
      x.fillText(f.name, f.x + 4, f.y);
    });
    for (const n in l.notes) {
      const p = l.notes[n];
      const on = lit.has(n);
      x.beginPath();
      x.arc(p.x, p.y, on ? 7 : 4, 0, 6.283);
      x.fillStyle = `rgba(${rvb(p.fam)},${on ? 1 : 0.8})`;
      x.fill();
      if (on) {
        x.strokeStyle = teinte('#E0E1E4');
        x.lineWidth = 1.6;
        x.stroke();
      }
      x.fillStyle = on ? teinte('#E0E1E4') : teinte('#A8ACB3');
      x.font = on ? '800 13.5px Figtree,sans-serif' : '12px Figtree,sans-serif';
      x.fillText(n, p.x + 13, p.y + 4);
    }
    x.translate(0, offM - offN);
    for (const m in l.mats) {
      const p = l.mats[m];
      const on = lit.has(m);
      const estSub = m === sub;
      const s = on ? 14 : 10;
      x.fillStyle = teinte('#2B2D31');
      x.strokeStyle = on ? teinte('#E0E1E4') : teinte('#51555D');
      x.lineWidth = on ? 1.8 : 1;
      x.setLineDash(on && estSub ? [3, 3] : []);
      x.beginPath();
      x.rect(p.x - s / 2, p.y - s / 2, s, s);
      x.fill();
      x.stroke();
      x.setLineDash([]);
      x.fillStyle = on && !estSub ? teinte('#E0E1E4') : teinte('#A8ACB3');
      x.font =
        on && !estSub
          ? '800 13.5px Figtree,sans-serif'
          : '12px Figtree,sans-serif';
      x.fillText(m, p.x + 13, p.y + 4);
    }
    x.restore();
    priceCard(l.price.x, l.price.y);
  }

  function reset() {
    timers.forEach(clearTimeout);
    timers = [];
    lit.clear();
    anim = null;
    stage = 0;
    surEtape(0);
    if (P) P.grains = [];
    scanT0 = 0;
  }

  return {
    hauteur: () =>
      Math.round(
        96 +
          Math.max((d.notes.length + 1.3) * 40, (MATS.length + 1) * 48, 150) +
          40,
      ),
    taille(w, h) {
      W = w;
      H = h;
      P = new Poudre(xp, w, h, {
        clear: true,
        max: 500,
        rmax: 1.2,
        rmin: 0.4,
        decay: 0.95,
      });
      layoutRead();
    },
    rejouer: reset,
    image(now) {
      if (!W || !L) return;
      x.clearRect(0, 0, W, H);
      reading(now);
    },
    carte: () => carte,
    survol(actif) {
      prH = actif;
    },
    fin() {
      timers.forEach(clearTimeout);
    },
  };
}
