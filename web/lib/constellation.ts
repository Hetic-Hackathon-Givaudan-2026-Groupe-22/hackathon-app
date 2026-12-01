// Constellation des saveurs du design Sillage (canvas c-const de sillage.js).
// La galaxie de notes, matières et prix est une illustration ; seul le chemin
// fourni par le service Data s'allume : la tendance vers son prix (ADR 0017).
// Notes et matières restent « à venir » tant que le Product ne les a pas données.

import { FAMILLES_RVB, Poudre } from './poudre';

type V3 = [number, number, number];
type Noeud = {
  v: V3;
  k: string;
  r: number;
  lab?: string;
  litAt: number;
  kids: Noeud[];
  x: number;
  y: number;
  d: number;
  ox: number;
  oy: number;
  ux: number;
  uy: number;
};

export type PrixConstellation = {
  nom: string;
  valeurDebut: number | null;
  valeurFin: number | null;
  unite: string | null;
  variationPct: number | null;
  source: string;
};

export type TextesConstellation = {
  famille: string;
  aVenir: string;
  risque: { eleve: string; moyen: string; faible: string; inconnu: string };
  surUnAn: string;
  colonnes: [string, string][];
  legende: [string, string, string, string, string];
  pied: (n: number) => string;
  hubs: Record<string, string>;
  illustration: string;
};

const D = Math.PI / 180;
const NC: Record<string, string> = {
  gourmand: '214,156,40',
  fruite: '222,104,140',
  vert: '52,160,118',
  floral: '104,122,226',
  mat: '112,118,136',
  prix: '206,96,56',
  passe: '40,44,56',
  misc: '176,182,196',
};
const COLX = [0.1, 0.36, 0.64, 0.88];

// Décor : des grappes anonymes ; seul le nœud du prix réel porte un nom
const GRAPPES: [string, number, number, string, number][] = [
  ['gourmand', 12, 0, 'notes_gourmandes', 8],
  ['mat', 2, 34, 'matieres', 7],
  ['prix', -26, 52, 'prix', 5],
  ['fruite', 34, -36, 'notes_fruitees', 7],
  ['vert', -30, -28, 'notes_vertes', 7],
  ['floral', 46, 34, 'notes_florales', 7],
  ['passe', -14, 100, 'tendances_passees', 5],
  ['mat', 22, 150, 'autres_matieres', 5],
  ['fruite', -8, -100, '', 3],
  ['floral', -48, -150, '', 4],
  ['prix', 40, -140, '', 4],
];

export type Constellation = {
  taille: (w: number, h: number) => void;
  mode: (m: 'galaxy' | 'read') => void;
  rejouer: () => void;
  image: (now: number) => void;
  // Pointeur, en coordonnées du canvas
  pointeur: (x: number, y: number) => void;
  sortie: () => void;
  glisser: (dx: number, dy: number, debut: boolean) => void;
  lacher: () => void;
};

export function creerConstellation(
  x: CanvasRenderingContext2D,
  xp: CanvasRenderingContext2D,
  donnees: {
    tendance: string;
    famille: string | null;
    prix: PrixConstellation | null;
  },
  T: TextesConstellation,
  reduit: boolean,
  surEtape: (k: number) => void,
): Constellation {
  let W = 0;
  let H = 0;
  let P: Poudre | null = null;
  let mode: 'galaxy' | 'read' = 'galaxy';
  let timers: ReturnType<typeof setTimeout>[] = [];
  let anim: { t: number } | null = null;
  let allume = false;
  let yaw = 15;
  let pitch = 8;
  let tY = 15;
  let tP = 8;
  let drag: { yw: number; pt: number } | null = null;
  let idleAt = 0;
  const MS = { x: -999, y: -999, vx: 0, vy: 0, t: 0, in: false };
  const RIP: { x: number; y: number; t: number; ux: number; uy: number }[] = [];
  const nodes: Noeud[] = [];
  const edges: [Noeud, Noeud][] = [];
  const cross: [Noeud, Noeud][] = [];
  const hubs: Noeud[] = [];
  let prixNoeud: Noeud | null = null;
  let CX = 0;
  let CY = 0;
  let R = 0;
  let trend = { x: 0, y: 0 };
  let price = { x: 0, y: 0 };
  const fam = donnees.famille ?? 'gourmand';

  const RR = (X: number, Y: number, w: number, h: number, r: number) => {
    x.beginPath();
    x.roundRect(X, Y, w, h, r);
  };

  // La galaxie, construite une fois avec un hasard reproductible
  {
    let seed = 21;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    const nrm = (v: V3): V3 => {
      const l = Math.hypot(v[0], v[1], v[2]);
      return [v[0] / l, v[1] / l, v[2] / l];
    };
    const cr = (a: V3, b: V3): V3 => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
    const dir = (la: number, lo: number): V3 => [
      Math.cos(la * D) * Math.cos(lo * D),
      Math.cos(la * D) * Math.sin(lo * D),
      Math.sin(la * D),
    ];
    const off = (c: V3, a: number, b: number): V3 => {
      let u: V3 = Math.abs(c[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
      u = nrm(cr(c, u));
      const v = cr(c, u);
      return nrm([
        c[0] + u[0] * a + v[0] * b,
        c[1] + u[1] * a + v[1] * b,
        c[2] + u[2] * a + v[2] * b,
      ]);
    };
    const add = (v: V3, k: string, r: number, lab?: string): Noeud => {
      const n: Noeud = {
        v,
        k,
        r,
        lab,
        litAt: 0,
        kids: [],
        x: 0,
        y: 0,
        d: 0,
        ox: 0,
        oy: 0,
        ux: 0,
        uy: 0,
      };
      nodes.push(n);
      return n;
    };
    let prixPose = false;
    for (const [k, la, lo, lab, nb] of GRAPPES) {
      const c = dir(la, lo);
      const hub = add(c, k, 5, lab ? T.hubs[lab] : undefined);
      hubs.push(hub);
      for (let i = 0; i < nb; i++) {
        const a = (i / nb) * 6.283 + rnd() * 0.3;
        const dd = 0.15 + 0.03 * rnd();
        const sb = add(off(c, Math.cos(a) * dd, Math.sin(a) * dd), k, 3.2);
        // Le premier nœud de la grappe des prix porte le prix réel
        if (k === 'prix' && !prixPose && donnees.prix) {
          sb.lab = donnees.prix.nom;
          prixNoeud = sb;
          prixPose = true;
        }
        hub.kids.push(sb);
        edges.push([hub, sb]);
        const n = sb === prixNoeud ? 60 : (18 + rnd() * 40) | 0;
        const rad = 0.035 + 0.03 * rnd() + (sb === prixNoeud ? 0.02 : 0);
        for (let j = 0; j < n; j++) {
          const rr = rad * Math.sqrt((j + 0.5) / n);
          const aa = j * 2.39996;
          const lf = add(
            off(sb.v, Math.cos(aa) * rr, Math.sin(aa) * rr),
            k,
            1.15,
          );
          sb.kids.push(lf);
          edges.push([sb, lf]);
        }
      }
    }
    for (let i = 0; i < hubs.length; i++)
      for (let j = i + 1; j < hubs.length; j++)
        if (rnd() < 0.45) cross.push([hubs[i], hubs[j]]);
    for (let i = 0; i < 260; i++) {
      const c = nrm([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]);
      const ctr = add(c, 'misc', 1.5);
      const n = 1 + ((rnd() * 5) | 0);
      for (let j = 0; j < n; j++) {
        const lf = add(
          off(c, (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.08),
          'misc',
          1,
        );
        edges.push([ctr, lf]);
      }
    }
    if (prixNoeud) {
      const v = (prixNoeud as Noeud).v;
      tY = Math.atan2(v[1], v[0]) / D;
      tP = Math.asin(v[2]) / D;
    }
  }

  function projAll() {
    CX = W * 0.5;
    CY = H * 0.52;
    R = Math.min(W, H) * 0.43;
    const cl = Math.cos(yaw * D);
    const sl = Math.sin(yaw * D);
    const cf = Math.cos(pitch * D);
    const sf = Math.sin(pitch * D);
    for (const n of nodes) {
      const v = n.v;
      const x1 = v[0] * cl + v[1] * sl;
      const y1 = -v[0] * sl + v[1] * cl;
      n.d = x1 * cf + v[2] * sf;
      const z2 = -x1 * sf + v[2] * cf;
      n.x = CX + R * y1;
      n.y = CY - R * z2;
    }
    trend = { x: Math.max(80, CX - R - 96), y: CY + R * 0.38 };
    price = { x: Math.min(W - 100, CX + R + 96), y: CY - R * 0.55 };
  }

  // Les points s'écartent au passage du pointeur, puis reviennent
  function part(now: number) {
    const live = now - MS.t < 160 && !drag;
    const sp = Math.hypot(MS.vx, MS.vy);
    const ux = sp > 0.01 ? MS.vx / sp : 1;
    const uy = sp > 0.01 ? MS.vy / sp : 0;
    const RA = Math.max(60, Math.min(120, R * 0.3));
    const inside = Math.hypot(MS.x - CX, MS.y - CY) < R;
    if (live && inside !== MS.in) {
      if (sp > 2) RIP.push({ x: MS.x, y: MS.y, t: now, ux, uy });
      MS.in = inside;
    }
    for (const n of nodes) {
      if (live && inside && n.d > -0.3) {
        const dx = n.x - MS.x;
        const dy = n.y - MS.y;
        const dd = dx * dx + dy * dy;
        if (dd < RA * RA) {
          const d = Math.sqrt(dd) || 1;
          const f = 1 - d / RA;
          const s = dx * -uy + dy * ux >= 0 ? 1 : -1;
          const k = f * f * (0.9 + Math.min(sp, 40) * 0.14);
          n.ux += -uy * s * k + (dx / d) * f * 0.5;
          n.uy += ux * s * k + (dy / d) * f * 0.5;
        }
      }
      if (n.ox || n.oy || n.ux || n.uy) {
        n.ux += -n.ox * 0.07;
        n.uy += -n.oy * 0.07;
        n.ux *= 0.82;
        n.uy *= 0.82;
        n.ox += n.ux;
        n.oy += n.uy;
        const m = Math.hypot(n.ox, n.oy);
        if (m > RA) {
          n.ox *= RA / m;
          n.oy *= RA / m;
        }
        if (
          Math.abs(n.ox) + Math.abs(n.oy) + Math.abs(n.ux) + Math.abs(n.uy) <
          0.01
        )
          n.ox = n.oy = n.ux = n.uy = 0;
        n.x += n.ox;
        n.y += n.oy;
      }
    }
    MS.vx *= 0.8;
    MS.vy *= 0.8;
  }

  function ripples(now: number) {
    for (let i = RIP.length - 1; i >= 0; i--) {
      const r = RIP[i];
      const t = (now - r.t) / 700;
      if (t >= 1) {
        RIP.splice(i, 1);
        continue;
      }
      for (let j = 0; j < 3; j++) {
        const tt = t - j * 0.12;
        if (tt <= 0) continue;
        x.strokeStyle = `rgba(104,122,226,${0.45 * (1 - tt)})`;
        x.lineWidth = 1.6;
        x.beginPath();
        x.arc(r.x, r.y, 8 + tt * 46, 0, 6.283);
        x.stroke();
      }
      if (t < 0.6)
        for (let j = 0; j < 8; j++) {
          const a = Math.atan2(r.uy, r.ux) + (j - 3.5) * 0.22;
          const dd = 10 + t * 70;
          x.fillStyle = `rgba(${NC[['gourmand', 'fruite', 'vert', 'floral'][j % 4]]},${0.8 * (1 - t / 0.6)})`;
          x.beginPath();
          x.arc(r.x + Math.cos(a) * dd, r.y + Math.sin(a) * dd, 2.2, 0, 6.283);
          x.fill();
        }
    }
  }

  const bez = (
    a: [number, number],
    b: [number, number],
    t: number,
  ): [number, number] => {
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
  };
  function curve(
    a: [number, number],
    b: [number, number],
    t: number,
    stroke: string,
    w: number,
  ) {
    x.beginPath();
    for (let s = 0; s <= t + 1e-6; s += 0.02) {
      const [px, py] = bez(a, b, Math.min(s, t));
      if (s) x.lineTo(px, py);
      else x.moveTo(px, py);
    }
    x.strokeStyle = stroke;
    x.lineWidth = w;
    x.stroke();
  }

  // Le seul chemin réel : de la tendance à son prix
  function chemin(now: number) {
    if (!donnees.prix) return;
    const A: [number, number] =
      mode === 'galaxy' ? [trend.x + 66, trend.y] : [COLX[0] * W + 70, H / 2];
    const B: [number, number] =
      mode === 'galaxy' && prixNoeud
        ? [prixNoeud.x, prixNoeud.y]
        : [COLX[3] * W - 86, H / 2];
    if (allume) curve(A, B, 1, 'rgba(23,26,33,.7)', 1.6);
    if (anim) {
      anim.t += reduit ? 1 : 0.014;
      const t = Math.min(1, anim.t);
      curve(A, B, t, 'rgba(23,26,33,.75)', 1.6);
      const [hx, hy] = bez(A, B, t);
      P?.emettre(hx, hy, FAMILLES_RVB.gourmand, 2, 8, 0.5);
      if (anim.t >= 1) {
        anim = null;
        allume = true;
        surEtape(3);
        if (prixNoeud && !prixNoeud.litAt) {
          prixNoeud.litAt = now;
          prixNoeud.kids.forEach((k, i) => (k.litAt = now + 60 + i * 9));
        }
      }
    }
  }

  function priceCard(px: number, py: number) {
    const p = donnees.prix;
    if (allume && p) {
      const v = p.variationPct;
      const niveau =
        v === null
          ? T.risque.inconnu
          : v >= 25
            ? T.risque.eleve
            : v >= 10
              ? T.risque.moyen
              : T.risque.faible;
      x.fillStyle = '#FDE3D6';
      RR(px - 86, py - 50, 172, 100, 14);
      x.fill();
      x.fillStyle = '#93361A';
      x.font = '700 10.5px "IBM Plex Mono",monospace';
      x.fillText(niveau, px - 72, py - 28);
      x.font = '800 21px Figtree,sans-serif';
      const f = (n: number | null) =>
        n === null ? '?' : n.toLocaleString('fr-FR');
      x.fillText(`${f(p.valeurDebut)} → ${f(p.valeurFin)}`, px - 72, py + 2);
      x.font = '600 12.5px Figtree,sans-serif';
      x.fillText(
        v === null
          ? (p.unite ?? '')
          : `${p.unite ?? ''} (${v >= 0 ? '+' : ''}${v.toLocaleString('fr-FR')} % ${T.surUnAn})`,
        px - 72,
        py + 22,
      );
      x.font = '11px Figtree,sans-serif';
      x.fillText(p.source, px - 72, py + 38);
    } else {
      x.setLineDash([5, 5]);
      x.strokeStyle = '#D3D6DE';
      x.lineWidth = 1.4;
      RR(px - 86, py - 50, 172, 100, 14);
      x.stroke();
      x.setLineDash([]);
      x.fillStyle = '#B4B8C4';
      x.font = '800 28px Figtree,sans-serif';
      x.textAlign = 'center';
      x.fillText('?', px, py + (p ? 10 : -2));
      if (!p) {
        x.font = '600 12px Figtree,sans-serif';
        x.fillText(T.aVenir, px, py + 22);
      }
      x.textAlign = 'left';
    }
  }

  function trendPill(tx: number, ty: number) {
    x.fillStyle = '#171A21';
    RR(tx - 70, ty - 24, 140, 48, 24);
    x.fill();
    x.fillStyle = '#fff';
    x.font = '800 16px Figtree,sans-serif';
    x.textAlign = 'center';
    x.fillText(donnees.tendance, tx, ty + 2);
    x.font = '600 11px Figtree,sans-serif';
    x.fillStyle = `rgb(${FAMILLES_RVB[fam as keyof typeof FAMILLES_RVB] ?? FAMILLES_RVB.gourmand})`;
    x.fillText(T.famille, tx, ty + 16);
    x.textAlign = 'left';
  }

  function galaxy(now: number) {
    if (!drag) {
      if (anim || !allume) {
        const dy = ((((tY - yaw) % 360) + 540) % 360) - 180;
        yaw += dy * 0.03;
        pitch += (tP - pitch) * 0.03;
        idleAt = now;
      } else if (now - idleAt > 3500 && !reduit) yaw += 0.05;
    }
    projAll();
    part(now);
    const at = x.createRadialGradient(CX, CY, R * 0.9, CX, CY, R * 1.12);
    at.addColorStop(0, 'rgba(169,184,245,.22)');
    at.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = at;
    x.beginPath();
    x.arc(CX, CY, R * 1.12, 0, 6.283);
    x.fill();
    const g = x.createRadialGradient(
      CX - R * 0.35,
      CY - R * 0.4,
      R * 0.05,
      CX,
      CY,
      R,
    );
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(1, '#F1F3F8');
    x.fillStyle = g;
    x.beginPath();
    x.arc(CX, CY, R, 0, 6.283);
    x.fill();
    x.strokeStyle = '#E2E5EC';
    x.lineWidth = 1;
    x.stroke();
    const lv = (n: Noeud) =>
      n.litAt && now >= n.litAt ? Math.min(1, (now - n.litAt) / 450) : 0;
    for (const front of [false, true]) {
      const byK: Record<string, [Noeud, Noeud][]> = {};
      for (const e of edges) {
        if (e[0].d + e[1].d > 0 !== front) continue;
        (byK[e[1].k] ??= []).push(e);
      }
      for (const k in byK) {
        x.strokeStyle = `rgba(${NC[k]},${front ? 0.26 : 0.06})`;
        x.lineWidth = 0.6;
        x.beginPath();
        for (const [a, b] of byK[k]) {
          x.moveTo(a.x, a.y);
          x.lineTo(b.x, b.y);
        }
        x.stroke();
      }
      x.strokeStyle = `rgba(130,138,160,${front ? 0.18 : 0.05})`;
      x.lineWidth = 0.8;
      x.beginPath();
      for (const [a, b] of cross) {
        if (a.d + b.d > 0 !== front) continue;
        x.moveTo(a.x, a.y);
        x.lineTo(b.x, b.y);
      }
      x.stroke();
      for (const n of nodes) {
        if (n.d > 0 !== front) continue;
        const l = lv(n);
        const dep = 0.5 + 0.5 * n.d;
        const al = front ? 0.45 + 0.5 * dep : 0.12;
        if (l > 0 && n.r > 3 && front) {
          const gr = x.createRadialGradient(n.x, n.y, 0, n.x, n.y, 30);
          gr.addColorStop(0, `rgba(${NC[n.k]},${0.4 * l})`);
          gr.addColorStop(1, 'rgba(255,255,255,0)');
          x.fillStyle = gr;
          x.beginPath();
          x.arc(n.x, n.y, 30, 0, 6.283);
          x.fill();
        }
        x.fillStyle = `rgba(${NC[n.k]},${l > 0 ? Math.max(al, 0.6 + 0.4 * l) : al})`;
        x.beginPath();
        x.arc(n.x, n.y, n.r * (0.7 + 0.5 * dep) * (1 + 0.6 * l), 0, 6.283);
        x.fill();
        if (l > 0.5 && n.r > 3) {
          x.strokeStyle = '#171A21';
          x.lineWidth = 1.4;
          x.stroke();
        }
      }
    }
    for (const h of hubs) {
      if (!h.lab || h.d < 0.15) continue;
      x.globalAlpha = Math.min(1, (h.d - 0.15) * 3);
      x.fillStyle = `rgb(${NC[h.k]})`;
      x.font = '700 10.5px "IBM Plex Mono",monospace';
      x.textAlign = 'center';
      x.fillText(h.lab, h.x, h.y - 12);
      x.textAlign = 'left';
      x.globalAlpha = 1;
    }
    chemin(now);
    P?.pas();
    if (prixNoeud && lv(prixNoeud) > 0.5 && prixNoeud.d >= 0 && prixNoeud.lab) {
      const p = prixNoeud;
      x.font = '800 12.5px Figtree,sans-serif';
      const tw = x.measureText(p.lab ?? '').width;
      x.fillStyle = 'rgba(255,255,255,.94)';
      x.strokeStyle = '#D3D7E0';
      x.lineWidth = 1;
      RR(p.x + 9, p.y - 10, tw + 12, 20, 10);
      x.fill();
      x.stroke();
      x.fillStyle = '#171A21';
      x.fillText(p.lab ?? '', p.x + 15, p.y + 4);
      x.setLineDash([3, 4]);
      x.strokeStyle = 'rgba(147,54,26,.6)';
      x.lineWidth = 1.2;
      x.beginPath();
      x.moveTo(p.x, p.y);
      x.lineTo(price.x - 86, price.y);
      x.stroke();
      x.setLineDash([]);
    }
    ripples(now);
    trendPill(trend.x, trend.y);
    priceCard(price.x, price.y);
    const LG: [string, string][] = [
      ['gourmand', T.legende[0]],
      ['mat', T.legende[1]],
      ['prix', T.legende[2]],
      ['passe', T.legende[3]],
      ['misc', T.legende[4]],
    ];
    LG.forEach(([k, t], i) => {
      x.fillStyle = `rgb(${NC[k]})`;
      x.beginPath();
      x.arc(24, 24 + i * 19, 4.5, 0, 6.283);
      x.fill();
      x.fillStyle = '#4A4F5C';
      x.font = '600 12px Figtree,sans-serif';
      x.fillText(t, 36, 28 + i * 19);
    });
    x.fillStyle = '#676C7C';
    x.font = '600 12.5px Figtree,sans-serif';
    x.fillText(T.pied(nodes.length), 18, H - 16);
  }

  function reading(now: number) {
    T.colonnes.forEach(([t, s], i) => {
      const cx = COLX[i] * W;
      const on = i === 0 || (i === 3 && allume);
      x.fillStyle = on ? '#171A21' : '#C9CDD7';
      x.beginPath();
      x.arc(cx - 62, 34, 11, 0, 6.283);
      x.fill();
      x.fillStyle = '#fff';
      x.font = '800 12px Figtree,sans-serif';
      x.textAlign = 'center';
      x.fillText(String(i + 1), cx - 62, 38);
      x.textAlign = 'left';
      x.fillStyle = on ? '#171A21' : '#8A8F9C';
      x.font = '800 15px Figtree,sans-serif';
      x.fillText(t, cx - 44, 32);
      x.fillStyle = '#8A8F9C';
      x.font = '12px Figtree,sans-serif';
      x.fillText(s, cx - 44, 49);
    });
    x.strokeStyle = '#EEF0F4';
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(16, 66);
    x.lineTo(W - 16, 66);
    x.stroke();
    // Notes et matières : pas encore fournies
    for (const i of [1, 2]) {
      const cx = COLX[i] * W;
      x.setLineDash([5, 5]);
      x.strokeStyle = '#D3D6DE';
      RR(cx - 70, H / 2 - 40, 140, 80, 14);
      x.stroke();
      x.setLineDash([]);
      x.fillStyle = '#8A8F9C';
      x.font = '600 13px Figtree,sans-serif';
      x.textAlign = 'center';
      x.fillText(T.aVenir, cx, H / 2 + 5);
      x.textAlign = 'left';
    }
    chemin(now);
    P?.pas();
    trendPill(COLX[0] * W, H / 2);
    priceCard(COLX[3] * W, H / 2);
  }

  function rejouer() {
    timers.forEach(clearTimeout);
    timers = [];
    allume = false;
    anim = null;
    nodes.forEach((n) => (n.litAt = 0));
    surEtape(0);
    if (!donnees.prix) return;
    timers.push(setTimeout(() => (anim = { t: 0 }), reduit ? 20 : 1400));
  }

  return {
    taille(w, h) {
      W = w;
      H = h;
      P = new Poudre(xp, w, h, { fade: 0.08, max: 1000 });
    },
    mode(m) {
      mode = m;
      P = new Poudre(xp, W, H, { fade: 0.08, max: 1000 });
    },
    rejouer,
    image(now) {
      if (!W) return;
      x.clearRect(0, 0, W, H);
      if (mode === 'galaxy') galaxy(now);
      else reading(now);
    },
    pointeur(nx, ny) {
      const t = performance.now();
      if (t - MS.t < 100) {
        MS.vx = MS.vx * 0.4 + (nx - MS.x) * 0.6;
        MS.vy = MS.vy * 0.4 + (ny - MS.y) * 0.6;
      }
      MS.x = nx;
      MS.y = ny;
      MS.t = t;
    },
    sortie() {
      MS.t = 0;
      MS.in = false;
    },
    glisser(dx, dy, debut) {
      if (mode !== 'galaxy') return;
      if (debut || !drag) drag = { yw: yaw, pt: pitch };
      yaw = drag.yw - dx * 0.35;
      pitch = Math.max(-70, Math.min(70, drag.pt + dy * 0.3));
    },
    lacher() {
      if (drag) {
        drag = null;
        idleAt = performance.now();
      }
    },
  };
}
