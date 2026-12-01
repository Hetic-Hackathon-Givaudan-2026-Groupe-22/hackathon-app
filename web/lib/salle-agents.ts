// Salle des agents du design Sillage (canvas c-room de sillage.js) : un open
// space isométrique où les agents se passent le dossier de bureau en bureau.
// Repris du design ; l'avancement vient de l'API (ADR 0007), pas d'un minuteur.

import { FAMILLES_POUDRE, FAMILLES_RVB } from './poudre';

type Pt = [number, number];
type Humeur =
  | 'none'
  | 'sleep'
  | 'coffee'
  | 'grumble'
  | 'chat'
  | 'watch'
  | 'stretch'
  | 'high5';

type Bot = {
  n: string;
  home: Pt;
  pos: Pt;
  tgt: Pt | null;
  onArrive: (() => void) | null;
  carry: boolean;
  say: string | null;
  sayT: number;
  phase: number;
  dist: number;
  foot: number;
  face: number;
  active: boolean;
  actT: number;
  act: Humeur | null;
  tapT: number;
  tapTo: number;
  yawnT: number;
  partner: number | null;
  h5T: number;
  chat: string[] | null;
  chatT: number;
};

export type TextesSalle = {
  // Une ligne par agent : [tâche, nom], dans l'ordre du dossier
  etapes: [string, string][];
  // Ce que dit chaque agent en travaillant
  paroles: string[];
  dossier: string;
  mur: string;
  cafe: string;
  passe: string;
  reveil: string;
  debout: string;
  conclusion: string;
  ronchon: string[];
  discussion: [string[], string[]];
  etats: {
    travaille: string;
    dort: string;
    cafe: string;
    rale: string;
    discute: string;
    observe: string;
    etire: string;
    celebre: string;
    deplace: string;
    fini: string;
    attend: string;
  };
};

const FAM = FAMILLES_RVB;
const FK = FAMILLES_POUDRE;

// 5 bureaux en boucle, et le décor de chacun (écrans, tableau, flacons, globe, lampe)
const BUREAUX: Pt[] = [
  [1.2, 1.2],
  [4.6, 0.8],
  [8, 1.2],
  [8, 5.2],
  [4.6, 5.8],
];
const DECOR = [0, 2, 4, 3, 5];
const TEINTES = [
  '169,184,245',
  '244,166,183',
  '120,170,220',
  '246,195,94',
  '120,126,142',
];
// Humeur d'un agent qui attend son tour, puis qui a fini
const ATTENTE: Humeur[] = ['none', 'grumble', 'coffee', 'sleep', 'sleep'];
const FINI: Humeur[] = ['sleep', 'grumble', 'stretch', 'sleep', 'none'];

export type Salle = {
  taille: (w: number, h: number) => void;
  // Agent au travail selon l'API (-1 : aucun ; nombre d'agents : tous ont fini)
  etape: (i: number) => void;
  rejouer: () => void;
  image: (now: number) => void;
};

export function creerSalle(
  x: CanvasRenderingContext2D,
  T: TextesSalle,
  reduit: boolean,
): Salle {
  let W = 0;
  let H = 0;
  let TW = 0;
  let TH = 0;
  let ox = 0;
  let oy = 0;
  let feet: { x: number; y: number; t: number; r: number; c: string }[] = [];
  let timers: ReturnType<typeof setTimeout>[] = [];
  let stepI = -1;
  let cible = -1;
  let deskDoc: number[] = [];
  const b2key: Pt[] = [];
  let PL: { x: number; y: number; w: number; h: number }[] = [];
  const n = BUREAUX.length;

  const bots: Bot[] = BUREAUX.map((d, i) => ({
    n: T.etapes[i]?.[1] ?? '',
    home: [d[0] + 0.6, d[1] + 1.35],
    pos: [d[0] + 0.6, d[1] + 1.35],
    tgt: null,
    onArrive: null,
    carry: false,
    say: null,
    sayT: 0,
    phase: Math.random() * 6,
    dist: 0,
    foot: 0,
    face: 1,
    active: false,
    actT: 0,
    act: null,
    tapT: 0,
    tapTo: 0,
    yawnT: 0,
    partner: null,
    h5T: 0,
    chat: null,
    chatT: 0,
  }));

  const iso = (gx: number, gy: number): Pt => [
    ox + ((gx - gy) * TW) / 2,
    oy + ((gx + gy) * TH) / 2,
  ];
  const later = (f: () => void, ms: number) =>
    timers.push(setTimeout(f, reduit ? Math.min(ms, 250) : ms));
  const clearT = () => {
    timers.forEach(clearTimeout);
    timers = [];
  };
  const RR = (X: number, Y: number, w: number, h: number, r: number) => {
    x.beginPath();
    x.roundRect(X, Y, w, h, r);
  };
  const moodOf = (i: number): Humeur => {
    const b = bots[i];
    if (b.act && !b.tgt && !b.active) return b.act;
    if (b.active || b.tgt || b.say) return 'none';
    return i > stepI ? ATTENTE[i] : FINI[i];
  };
  const go2 = (b: Bot, t: Pt, f?: () => void) => {
    b.tgt = t;
    b.onArrive = f ?? null;
  };

  function reset() {
    clearT();
    feet = [];
    stepI = -1;
    deskDoc = [];
    bots.forEach((b) => {
      b.pos = [...b.home];
      b.tgt = null;
      b.onArrive = null;
      b.carry = false;
      b.say = null;
      b.active = false;
      b.tapT = 0;
      b.yawnT = 0;
      b.act = null;
      b.partner = null;
      b.chat = null;
    });
    bots[0].carry = true;
  }

  function afterHand(i: number) {
    const b = bots[i];
    b.active = false;
    if (i === 0)
      go2(b, [6.0, 2.4], () => {
        b.act = 'watch';
      });
    else if (i === 2)
      go2(b, [...b.home], () => {
        b.act = 'stretch';
      });
    else if (i === 3)
      go2(b, [...b.home], () => {
        b.act = 'sleep';
      });
    else go2(b, [...b.home]);
  }

  // Petites scènes entre agents qui ne travaillent pas
  function extras(i: number) {
    if (i === 2) {
      const v = bots[0];
      v.act = null;
      go2(v, [...v.home], () => {
        v.act = 'sleep';
      });
      const s = bots[1];
      const h = bots[3];
      later(() => {
        go2(h, [5.6, 3.3]);
        go2(s, [4.7, 3.3], () => {
          const t = performance.now();
          s.act = 'chat';
          s.chat = T.discussion[0];
          s.chatT = t;
          h.act = 'chat';
          h.chat = T.discussion[1];
          h.chatT = t + 1600;
        });
      }, 900);
    }
    if (i === 4) {
      const s = bots[1];
      const h = bots[3];
      s.act = null;
      h.act = null;
      go2(s, [...s.home], () => {
        s.act = 'grumble';
      });
      go2(h, [...h.home], () => {
        h.act = 'stretch';
      });
    }
  }

  function celebrate() {
    const spots: Record<number, Pt> = {
      1: [4.2, 3.8],
      2: [4.95, 3.8],
      3: [5.8, 4.05],
      0: [6.55, 4.05],
    };
    const pair: Record<number, number> = { 1: 2, 2: 1, 3: 0, 0: 3 };
    [0, 1, 2, 3].forEach((k) => {
      const b = bots[k];
      later(
        () => {
          b.act = null;
          b.say = null;
          go2(b, spots[k], () => {
            b.act = 'high5';
            b.partner = pair[k];
            b.h5T = performance.now();
          });
        },
        300 + k * 200,
      );
    });
  }

  // L'agent i prend le dossier : il travaille et parle
  function demarrer(i: number) {
    const b = bots[i];
    const endormi = ATTENTE[i] === 'sleep';
    stepI = i;
    extras(i);
    b.active = true;
    b.act = null;
    b.actT = performance.now() + (endormi ? 1500 : 0);
    if (endormi) {
      b.say = T.reveil;
      b.sayT = performance.now();
      b.yawnT = performance.now();
      later(() => {
        b.say = T.paroles[i] ?? null;
        b.sayT = performance.now();
      }, 1300);
    } else {
      b.say = T.paroles[i] ?? null;
      b.sayT = performance.now();
    }
  }

  // L'agent i a fini : il porte le dossier au suivant (ou conclut)
  function passer(i: number, suite: () => void) {
    const b = bots[i];
    if (i === n - 1) {
      b.active = false;
      b.say = T.conclusion;
      b.sayT = performance.now();
      stepI = n;
      celebrate();
      suite();
      return;
    }
    const nb = bots[i + 1];
    b.carry = true;
    deskDoc[i] = 0;
    b.say = null;
    b.tgt = [nb.home[0] - 0.55, nb.home[1] + 0.2];
    b.onArrive = () => {
      const dort = ATTENTE[i + 1] === 'sleep';
      b.say = dort ? T.debout : T.passe;
      b.sayT = performance.now();
      b.carry = false;
      b.tapT = dort ? performance.now() : 0;
      b.tapTo = i + 1;
      deskDoc[i + 1] = performance.now();
      later(() => {
        b.say = null;
        afterHand(i);
        suite();
      }, 1200);
    };
  }

  // Rattrape l'API, une étape à la fois, pour que chaque passage se voie
  let enCours = false;
  function avancer() {
    if (enCours || stepI >= cible || stepI >= n) return;
    enCours = true;
    const fin = () => {
      enCours = false;
      avancer();
    };
    if (stepI < 0) {
      bots[0].carry = false;
      demarrer(0);
      later(fin, 900);
      return;
    }
    passer(stepI, () => {
      if (stepI < n) demarrer(stepI + 1);
      later(fin, 900);
    });
  }

  // primitives de dessin
  function poly(pts: Pt[], fill: string | null, stroke?: string) {
    x.beginPath();
    pts.forEach((p, k) => (k ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
    x.closePath();
    if (fill) {
      x.fillStyle = fill;
      x.fill();
    }
    if (stroke) {
      x.strokeStyle = stroke;
      x.lineWidth = 1;
      x.stroke();
    }
  }
  function box(
    gx: number,
    gy: number,
    w: number,
    d: number,
    h: number,
    top: string,
    left: string,
    right: string,
    stroke: string,
  ) {
    const a = iso(gx, gy);
    const b = iso(gx + w, gy);
    const cc = iso(gx + w, gy + d);
    const e = iso(gx, gy + d);
    poly([e, cc, [cc[0], cc[1] - h], [e[0], e[1] - h]], left);
    poly([b, cc, [cc[0], cc[1] - h], [b[0], b[1] - h]], right);
    poly(
      [
        [a[0], a[1] - h],
        [b[0], b[1] - h],
        [cc[0], cc[1] - h],
        [e[0], e[1] - h],
      ],
      top,
      stroke,
    );
  }
  function monitor(
    X: number,
    Y: number,
    w: number,
    h: number,
    on: boolean,
    col: string,
    kind: 'curve' | 'lines',
    now: number,
  ) {
    x.fillStyle = '#2A2E38';
    x.fillRect(X - 1.5, Y - h * 0.3, 3, h * 0.3);
    x.fillRect(X - w * 0.18, Y - 2, w * 0.36, 3);
    const top = Y - h * 0.3 - h;
    x.fillStyle = '#171A21';
    RR(X - w / 2, top, w, h, 3);
    x.fill();
    x.fillStyle = on ? `rgba(${col},.95)` : '#2E3340';
    RR(X - w / 2 + 2, top + 2, w - 4, h - 4, 2);
    x.fill();
    x.strokeStyle = on ? 'rgba(23,26,33,.6)' : 'rgba(255,255,255,.2)';
    x.lineWidth = 1;
    x.beginPath();
    const x0 = X - w / 2 + 5;
    const y0 = top + 5;
    const ww = w - 10;
    const hh = h - 10;
    if (kind === 'curve') {
      for (let k = 0; k <= 12; k++) {
        const xx = x0 + (ww * k) / 12;
        const yy =
          y0 +
          hh * (0.85 - 0.7 * (k / 12) ** 2 + 0.07 * Math.sin(k + now * 0.004));
        if (k) x.lineTo(xx, yy);
        else x.moveTo(xx, yy);
      }
    } else {
      for (let k = 0; k < 3; k++) {
        x.moveTo(x0, y0 + 3 + (k * hh) / 3);
        x.lineTo(
          x0 + ww * (0.45 + (0.4 * ((k * 37 + 7) % 10)) / 10),
          y0 + 3 + (k * hh) / 3,
        );
      }
    }
    x.stroke();
  }
  function mug(X: number, Y: number, col: string) {
    x.fillStyle = '#fff';
    x.strokeStyle = '#171A21';
    x.lineWidth = 1;
    RR(X - 4, Y - 9, 8, 9, 2);
    x.fill();
    x.stroke();
    x.fillStyle = `rgb(${col})`;
    x.fillRect(X - 4, Y - 6, 8, 2);
    x.beginPath();
    x.arc(X + 5, Y - 5, 2.5, -1.3, 1.3);
    x.stroke();
  }
  function plant(X: number, Y: number, sz: number) {
    x.fillStyle = '#E7D9C6';
    x.strokeStyle = '#B9A88F';
    x.lineWidth = 1;
    RR(X - 8 * sz, Y - 12 * sz, 16 * sz, 12 * sz, 3 * sz);
    x.fill();
    x.stroke();
    const feuilles: [number, number, number, number][] = [
      [-6, -20, 7, -0.5],
      [5, -22, 8, 0.5],
      [0, -30, 7, 0],
      [-9, -28, 6, -0.8],
      [8, -31, 6, 0.8],
      [-2, -38, 5, 0.1],
    ];
    for (const [dx, dy, r, a] of feuilles) {
      x.fillStyle = dy < -28 ? '#7DB596' : '#5E9E7E';
      x.beginPath();
      x.ellipse(X + dx * sz, Y + dy * sz, r * sz, r * 0.55 * sz, a, 0, 6.283);
      x.fill();
    }
  }

  function room(now: number) {
    const Hw = TH * 3.3;
    const A0 = iso(-1.2, -1.2);
    const A1 = iso(10.8, -1.2);
    const B1 = iso(-1.2, 8.8);
    const C1 = iso(10.8, 8.8);
    poly([A0, A1, C1, B1], '#FAFBFD');
    x.strokeStyle = '#EEF0F5';
    x.lineWidth = 1;
    for (let g = -1; g <= 10; g++) {
      const a = iso(g, -1.2);
      const b = iso(g, 8.8);
      x.beginPath();
      x.moveTo(a[0], a[1]);
      x.lineTo(b[0], b[1]);
      x.stroke();
    }
    for (let g = -1; g <= 8; g++) {
      const a = iso(-1.2, g);
      const b = iso(10.8, g);
      x.beginPath();
      x.moveTo(a[0], a[1]);
      x.lineTo(b[0], b[1]);
      x.stroke();
    }
    poly([A0, A1, [A1[0], A1[1] - Hw], [A0[0], A0[1] - Hw]], '#F2F3F7');
    poly([A0, B1, [B1[0], B1[1] - Hw], [A0[0], A0[1] - Hw]], '#EAECF1');
    x.strokeStyle = '#D9DCE4';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(B1[0], B1[1]);
    x.lineTo(A0[0], A0[1]);
    x.lineTo(A1[0], A1[1]);
    x.stroke();
    // fenêtre
    const w0 = iso(1.8, -1.2);
    const w1 = iso(5.2, -1.2);
    const wy0 = Hw * 0.22;
    const wy1 = Hw * 0.78;
    const sky = x.createLinearGradient(0, w0[1] - wy1, 0, w0[1] - wy0);
    sky.addColorStop(0, '#E4EEFA');
    sky.addColorStop(1, '#F5F8FC');
    x.beginPath();
    [
      [w0[0], w0[1] - wy0],
      [w1[0], w1[1] - wy0],
      [w1[0], w1[1] - wy1],
      [w0[0], w0[1] - wy1],
    ].forEach((p, k) => (k ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
    x.closePath();
    x.fillStyle = sky;
    x.fill();
    x.strokeStyle = '#C4C9D4';
    x.lineWidth = 1;
    x.stroke();
    const wm = iso(3.5, -1.2);
    x.strokeStyle = '#C4C9D4';
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(wm[0], wm[1] - wy0);
    x.lineTo(wm[0], wm[1] - wy1);
    x.stroke();
    x.fillStyle = 'rgba(255,255,255,.7)';
    x.beginPath();
    const cl = iso(2.6 + 0.3 * Math.sin(now * 0.0002), -1.2);
    x.ellipse(cl[0], cl[1] - Hw * 0.6, 14, 5, -0.45, 0, 6.283);
    x.fill();
    // horloge
    const ck = iso(7.4, -1.2);
    const cx2 = ck[0];
    const cy2 = ck[1] - Hw * 0.6;
    x.fillStyle = '#fff';
    x.strokeStyle = '#171A21';
    x.lineWidth = 1.4;
    x.beginPath();
    x.ellipse(cx2, cy2, 11, 13, -0.45, 0, 6.283);
    x.fill();
    x.stroke();
    const tm = now * 0.0004;
    x.beginPath();
    x.moveTo(cx2, cy2);
    x.lineTo(cx2 + 7 * Math.cos(tm), cy2 + 7 * Math.sin(tm));
    x.moveTo(cx2, cy2);
    x.lineTo(cx2 + 4 * Math.cos(tm / 12), cy2 + 4 * Math.sin(tm / 12));
    x.stroke();
    // tableau de poudre sur le mur de gauche
    const p0 = iso(-1.2, 2.2);
    const p1 = iso(-1.2, 4.4);
    poly(
      [
        [p0[0], p0[1] - Hw * 0.25],
        [p1[0], p1[1] - Hw * 0.25],
        [p1[0], p1[1] - Hw * 0.8],
        [p0[0], p0[1] - Hw * 0.8],
      ],
      '#fff',
      '#171A21',
    );
    for (let k = 0; k < 26; k++) {
      const u = ((k * 37) % 26) / 26;
      const v = ((k * 53) % 26) / 26;
      const px = p0[0] + (p1[0] - p0[0]) * (0.12 + 0.76 * u);
      const py =
        p0[1] + (p1[1] - p0[1]) * (0.12 + 0.76 * u) - Hw * (0.32 + 0.4 * v);
      x.fillStyle = `rgba(${FAM[FK[k % 4]]},.85)`;
      x.beginPath();
      x.arc(px, py, 2 + ((k * 7) % 3), 0, 6.283);
      x.fill();
    }
    const tl = iso(-1.2, 3.3);
    x.save();
    x.translate(tl[0], tl[1] - Hw * 0.18);
    x.transform(1, 0.5, 0, 1, 0, 0);
    x.fillStyle = '#4A4F5C';
    x.font = '700 9px "IBM Plex Mono",monospace';
    x.textAlign = 'center';
    x.fillText(T.mur, 0, 0);
    x.restore();
    // tapis et dossier
    poly(
      [iso(3.4, 2.9), iso(6.6, 2.9), iso(6.6, 4.5), iso(3.4, 4.5)],
      'rgba(246,195,94,.12)',
      'rgba(246,195,94,.35)',
    );
    const [rx, ry] = iso(5, 3.7);
    x.fillStyle = '#8A8F9C';
    x.font = '600 10.5px "IBM Plex Mono",monospace';
    x.textAlign = 'center';
    x.fillText(T.dossier, rx, ry + 4);
    x.textAlign = 'left';
    const pl1 = iso(10.2, -0.6);
    const pl2 = iso(-0.6, 8.2);
    plant(pl1[0], pl1[1], 1.3);
    plant(pl2[0], pl2[1], 1.3);
    // machine à café et fontaine à eau, contre le mur du fond
    box(
      -1.15,
      6.0,
      0.55,
      0.7,
      TH * 1.25,
      '#F4F5F8',
      '#D7DBE3',
      '#C7CCD6',
      '#B9BFCB',
    );
    {
      const [mx, my] = iso(-0.62, 6.35);
      x.fillStyle = '#171A21';
      RR(mx - 9, my - TH * 1.18, 18, 10, 3);
      x.fill();
      x.fillStyle = `rgb(${FAM.gourmand})`;
      x.fillRect(mx - 6, my - TH * 1.15, 4, 4);
      x.fillStyle = '#fff';
      x.strokeStyle = '#171A21';
      x.lineWidth = 1;
      RR(mx - 4, my - TH * 0.55, 8, 8, 2);
      x.fill();
      x.stroke();
      x.strokeStyle = 'rgba(23,26,33,.3)';
      x.beginPath();
      for (let y = 0; y < 8; y++) {
        const yy = my - TH * 0.6 - y * 2;
        const xx = mx + Math.sin(now * 0.006 + y) * 1.4;
        if (y) x.lineTo(xx, yy);
        else x.moveTo(xx, yy);
      }
      x.stroke();
      x.fillStyle = '#5F6472';
      x.font = '600 9px "IBM Plex Mono",monospace';
      x.textAlign = 'center';
      x.fillText(T.cafe, mx, my - TH * 1.32);
      x.textAlign = 'left';
    }
    box(
      -1.1,
      7.0,
      0.45,
      0.45,
      TH * 1.05,
      '#FFFFFF',
      '#DCE0E8',
      '#CDD2DC',
      '#B9BFCB',
    );
    {
      const [wx, wy] = iso(-0.88, 7.22);
      x.fillStyle = 'rgba(169,200,245,.75)';
      x.strokeStyle = '#8FA6C9';
      x.lineWidth = 1;
      RR(wx - 7, wy - TH * 1.05 - 20, 14, 20, 6);
      x.fill();
      x.stroke();
    }
    // le parcours du dossier, d'un bureau à l'autre
    const pts = BUREAUX.map(([gx, gy]) => iso(gx + 0.8, gy + 1.75));
    x.lineWidth = 2;
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, ay] = pts[k];
      const [bx, by] = pts[k + 1];
      const fait = k < stepI;
      x.setLineDash(fait ? [] : [5, 6]);
      x.strokeStyle = fait
        ? `rgba(${TEINTES[k]},.85)`
        : 'rgba(150,156,172,.35)';
      x.beginPath();
      x.moveTo(ax, ay);
      x.lineTo(bx, by);
      x.stroke();
      const mx = (ax + bx) / 2;
      const my = (ay + by) / 2;
      const an = Math.atan2(by - ay, bx - ax);
      x.save();
      x.translate(mx, my);
      x.rotate(an);
      x.fillStyle = fait ? `rgb(${TEINTES[k]})` : 'rgba(150,156,172,.5)';
      x.beginPath();
      x.moveTo(5, 0);
      x.lineTo(-4, -4);
      x.lineTo(-4, 4);
      x.closePath();
      x.fill();
      x.restore();
    }
    x.setLineDash([]);
  }

  function drawDesk(i: number, now: number) {
    const [gx, gy] = BUREAUX[i];
    const on = bots[i].active && now - bots[i].actT > 650;
    const col = TEINTES[i];
    const h = TH * 0.85;
    if (bots[i].active) {
      const [cx, cy] = iso(gx + 0.8, gy + 0.9);
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, TW * 1.6);
      g.addColorStop(0, `rgba(${col},.30)`);
      g.addColorStop(1, `rgba(${col},0)`);
      poly(
        [
          iso(gx - 0.6, gy - 0.6),
          iso(gx + 2.2, gy - 0.6),
          iso(gx + 2.2, gy + 2.4),
          iso(gx - 0.6, gy + 2.4),
        ],
        null,
      );
      x.fillStyle = g;
      x.fill();
    }
    poly(
      [
        iso(gx + 0.15, gy + 0.25),
        iso(gx + 1.85, gy + 0.25),
        iso(gx + 1.85, gy + 1.2),
        iso(gx + 0.15, gy + 1.2),
      ],
      null,
    );
    x.fillStyle = 'rgba(23,26,33,.06)';
    x.fill();
    box(gx, gy, 1.6, 0.9, h, '#FFFFFF', '#E8EBF1', '#DBDFE7', '#CDD1DA');
    const at = (u: number, v: number): Pt => {
      const p = iso(gx + u, gy + v);
      return [p[0], p[1] - h];
    };
    const M = TW * 0.44;
    const decor = DECOR[i];
    if (decor === 0) {
      for (const [u, v] of [
        [0.3, 0.35],
        [0.8, 0.22],
        [1.3, 0.35],
      ]) {
        const [X, Y] = at(u, v);
        monitor(X, Y, M * 0.78, M * 0.52, on, col, 'curve', now);
      }
      const [mx, my] = at(1.45, 0.78);
      mug(mx, my, col);
    } else if (decor === 2) {
      const [X, Y] = at(0.7, 0.35);
      monitor(X, Y, M, M * 0.62, on, col, 'curve', now);
      const [wx, wy] = iso(gx + 2.05, gy + 0.15);
      x.strokeStyle = '#8D93A0';
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(wx - 16, wy + 2);
      x.lineTo(wx - 16, wy - TH * 1.6);
      x.moveTo(wx + 34, wy + 8);
      x.lineTo(wx + 34, wy - TH * 1.5);
      x.stroke();
      x.fillStyle = '#fff';
      x.strokeStyle = '#9AA0AE';
      x.lineWidth = 1.4;
      x.beginPath();
      x.rect(wx - 24, wy - TH * 2.7, 66, TH * 1.35);
      x.fill();
      x.stroke();
      x.strokeStyle = `rgb(${FAM.fruite})`;
      x.lineWidth = 2;
      x.beginPath();
      const bx = wx - 20;
      const by = wy - TH * 1.5;
      for (let k = 0; k <= 20; k++) {
        const xx = bx + k * 2.8;
        const yy = by - TH * 0.95 * Math.exp(-Math.pow((k - 6) / 2.1, 2));
        if (k) x.lineTo(xx, yy);
        else x.moveTo(xx, yy);
      }
      x.stroke();
      x.fillStyle = '#171A21';
      x.font = '800 14px Figtree,sans-serif';
      x.fillText('?', wx + 28, wy - TH * 2.3);
    } else if (decor === 3) {
      const [X, Y] = at(0.5, 0.3);
      monitor(X, Y, M * 0.9, M * 0.6, on, col, 'lines', now);
      FK.forEach((f, k) => {
        const [fx, fy] = at(1.0 + k * 0.15, 0.5 + k * 0.06);
        x.fillStyle = `rgba(${FAM[f]},.95)`;
        x.strokeStyle = '#171A21';
        x.lineWidth = 1;
        RR(fx - 3.5, fy - 13, 7, 13, 2);
        x.fill();
        x.stroke();
        x.fillStyle = '#171A21';
        x.fillRect(fx - 1.5, fy - 16, 3, 3);
      });
      const [mx, my] = at(0.22, 0.75);
      mug(mx, my, col);
    } else if (decor === 4) {
      const [X, Y] = at(0.55, 0.3);
      monitor(X, Y, M, M * 0.6, on, col, 'lines', now);
      const [g2x, g2y] = at(1.3, 0.5);
      x.strokeStyle = '#8D93A0';
      x.lineWidth = 1.6;
      x.beginPath();
      x.moveTo(g2x, g2y);
      x.lineTo(g2x, g2y - 9);
      x.moveTo(g2x - 6, g2y);
      x.lineTo(g2x + 6, g2y);
      x.stroke();
      x.fillStyle = '#EEF3FA';
      x.strokeStyle = '#171A21';
      x.lineWidth = 1.2;
      x.beginPath();
      x.arc(g2x, g2y - 20, 11, 0, 6.283);
      x.fill();
      x.stroke();
      x.strokeStyle = 'rgba(23,26,33,.4)';
      x.beginPath();
      x.ellipse(
        g2x,
        g2y - 20,
        2 + 5 * Math.abs(Math.sin(now * 0.0012)),
        11,
        0,
        0,
        6.283,
      );
      x.moveTo(g2x - 11, g2y - 20);
      x.lineTo(g2x + 11, g2y - 20);
      x.stroke();
      x.fillStyle = `rgb(${FAM.gourmand})`;
      x.beginPath();
      x.arc(g2x + 4, g2y - 23, 2, 0, 6.283);
      x.fill();
    } else {
      const [X, Y] = at(0.7, 0.3);
      monitor(X, Y, M, M * 0.62, on, col, 'lines', now);
      const [lx, ly] = at(1.35, 0.3);
      x.strokeStyle = '#171A21';
      x.lineWidth = 1.6;
      x.beginPath();
      x.moveTo(lx - 6, ly);
      x.lineTo(lx + 6, ly);
      x.moveTo(lx, ly);
      x.lineTo(lx - 3, ly - 20);
      x.lineTo(lx + 6, ly - 28);
      x.stroke();
      x.fillStyle = '#FFF4D6';
      x.beginPath();
      x.moveTo(lx + 2, ly - 31);
      x.lineTo(lx + 15, ly - 25);
      x.lineTo(lx + 8, ly - 19);
      x.closePath();
      x.fill();
      x.stroke();
      const [px, py] = at(1.45, 0.78);
      plant(px, py, 0.75);
    }
    {
      const [kx, ky] = at(0.62, 0.74);
      x.save();
      x.translate(kx, ky);
      x.transform(1, 0.5, -1, 0.5, 0, 0);
      x.fillStyle = '#E9EBF1';
      x.strokeStyle = '#8D93A0';
      x.lineWidth = 1;
      RR(-13, -5, 26, 10, 2);
      x.fill();
      x.stroke();
      x.fillStyle = '#B4B9C5';
      for (let r = 0; r < 2; r++)
        for (let q = 0; q < 6; q++)
          x.fillRect(-11 + q * 3.8, -3.2 + r * 3.6, 2.6, 2.4);
      if (on) {
        const hk = (Math.floor(now / 120) + i) % 12;
        x.fillStyle = `rgb(${col})`;
        x.fillRect(-11 + (hk % 6) * 3.8, -3.2 + (hk > 5 ? 3.6 : 0), 2.6, 2.4);
      }
      x.restore();
      const [mx2, my2] = at(1.0, 0.78);
      x.fillStyle = '#E9EBF1';
      x.strokeStyle = '#8D93A0';
      x.beginPath();
      x.ellipse(mx2, my2, 3.4, 2.2, 0, 0, 6.283);
      x.fill();
      x.stroke();
      b2key[i] = [kx, ky];
    }
    if (deskDoc[i]) {
      const age = now - deskDoc[i];
      const yo = -Math.max(0, 1 - age / 350) * 16;
      const [dx, dy] = at(1.05, 0.62);
      x.save();
      x.translate(dx, dy + yo);
      x.transform(1, 0.5, -1, 0.5, 0, 0);
      x.fillStyle = '#fff';
      x.strokeStyle = '#171A21';
      x.lineWidth = 1;
      x.fillRect(-7, -9, 14, 18);
      x.strokeRect(-7, -9, 14, 18);
      x.fillStyle = `rgb(${FAM.gourmand})`;
      x.fillRect(-5, -6, 10, 2.2);
      x.fillStyle = '#C9CDD7';
      x.fillRect(-5, -1, 10, 1.6);
      x.fillRect(-5, 3, 7, 1.6);
      x.restore();
    }
    const ch = iso(gx + 0.8, gy + 1.2);
    x.fillStyle = '#3A3F4C';
    RR(ch[0] - 10, ch[1] - 22, 20, 14, 5);
    x.fill();
    x.fillStyle = '#2A2E38';
    x.fillRect(ch[0] - 1.5, ch[1] - 8, 3, 7);
    x.beginPath();
    x.ellipse(ch[0], ch[1], 8, 3, 0, 0, 6.283);
    x.fill();
    x.textAlign = 'left';
  }

  function drawDeskLabel(i: number, now: number) {
    const [gx, gy] = BUREAUX[i];
    const on = bots[i].active && now - bots[i].actT > 650;
    const col = TEINTES[i];
    const [lx2, ly2] = iso(gx + 0.8, gy + 0.9);
    const titre = `${i + 1} · ${T.etapes[i]?.[0] ?? ''}`;
    x.font = '700 11.5px Figtree,sans-serif';
    const lw = Math.max(x.measureText(titre).width, 90) + 20;
    x.fillStyle = 'rgba(255,255,255,.9)';
    RR(lx2 - lw / 2, ly2 + 9, lw, 54, 10);
    x.fill();
    x.textAlign = 'center';
    x.fillStyle = on ? '#171A21' : '#5A5F6C';
    x.fillText(titre, lx2, ly2 + 22);
    x.font = '500 11px Figtree,sans-serif';
    x.fillStyle = '#7A7F8C';
    x.fillText(T.etapes[i]?.[1] ?? '', lx2, ly2 + 36);
    const b = bots[i];
    const md = moodOf(i);
    const E = T.etats;
    const st: [string, string] = b.active
      ? [E.travaille, col]
      : md === 'sleep'
        ? [E.dort, '201,204,214']
        : md === 'coffee'
          ? [E.cafe, '246,195,94']
          : md === 'grumble'
            ? [E.rale, '244,166,183']
            : md === 'chat'
              ? [E.discute, '169,184,245']
              : md === 'watch'
                ? [E.observe, '169,184,245']
                : md === 'stretch'
                  ? [E.etire, '142,214,184']
                  : md === 'high5'
                    ? [E.celebre, '142,214,184']
                    : b.tgt
                      ? [E.deplace, '169,184,245']
                      : i < stepI
                        ? [E.fini, '142,214,184']
                        : [E.attend, '220,223,230'];
    x.font = '700 10px Figtree,sans-serif';
    const tw = x.measureText(st[0]).width;
    x.fillStyle = `rgba(${st[1]},.35)`;
    RR(lx2 - tw / 2 - 8, ly2 + 43, tw + 16, 16, 8);
    x.fill();
    x.fillStyle = '#2D313C';
    x.fillText(st[0], lx2, ly2 + 54.5);
    x.textAlign = 'left';
  }

  function drawBody(
    b: Bot,
    i: number,
    now: number,
    sx: number,
    sy: number,
    s: number,
    sw: number,
    mood: Humeur,
  ) {
    const col = TEINTES[i];
    x.lineCap = 'round';
    if (mood !== 'sleep') {
      x.strokeStyle = '#2A2E38';
      x.lineWidth = 3.6 * s;
      x.beginPath();
      x.moveTo(sx - 3.4 * s, sy - 12 * s);
      x.lineTo(sx - 3.4 * s + sw * 0.6, sy - 2.5 * s);
      x.moveTo(sx + 3.4 * s, sy - 12 * s);
      x.lineTo(sx + 3.4 * s - sw * 0.6, sy - 2.5 * s);
      x.stroke();
      x.fillStyle = '#2A2E38';
      x.beginPath();
      x.ellipse(
        sx - 3.4 * s + sw * 0.6,
        sy - 1.8 * s,
        3 * s,
        1.7 * s,
        0,
        0,
        6.283,
      );
      x.ellipse(
        sx + 3.4 * s - sw * 0.6,
        sy - 1.8 * s,
        3 * s,
        1.7 * s,
        0,
        0,
        6.283,
      );
      x.fill();
    }
    const arm = (fx: number, tx: number, ty: number) => {
      x.strokeStyle = '#171A21';
      x.lineWidth = 4 * s;
      x.beginPath();
      x.moveTo(fx, sy - 25 * s);
      x.lineTo(tx, ty);
      x.stroke();
      x.strokeStyle = '#F4F5F8';
      x.lineWidth = 2.2 * s;
      x.beginPath();
      x.moveTo(fx, sy - 25 * s);
      x.lineTo(tx, ty);
      x.stroke();
      x.fillStyle = '#fff';
      x.strokeStyle = '#171A21';
      x.lineWidth = 1.2 * s;
      x.beginPath();
      x.arc(tx, ty, 2.6 * s, 0, 6.283);
      x.fill();
      x.stroke();
    };
    let L: Pt = [sx - 11 * s - sw * 0.5, sy - 15 * s];
    let Rr: Pt = [sx + 11 * s + sw * 0.5, sy - 15 * s];
    if (mood === 'stretch') {
      const up = Math.sin(now * 0.004 + i) * 3 * s;
      L = [sx - 12 * s, sy - 39 * s - up];
      Rr = [sx + 12 * s, sy - 39 * s + up];
    }
    if (mood === 'coffee' || b.carry) Rr = [sx + 11 * s, sy - 20 * s];
    if (mood === 'sleep') {
      L = [sx - 1 * s, sy - 41 * s];
      Rr = [sx + 6 * s, sy - 43 * s];
    }
    if (mood === 'watch') {
      L = [sx - 9 * s, sy - 17 * s];
      Rr = [sx + 9 * s, sy - 17 * s];
    }
    if (mood === 'chat')
      Rr = [sx + 11 * s, sy - (24 + 5 * Math.sin(now * 0.012 + i)) * s];
    if (mood === 'high5' && b.partner !== null && bots[b.partner]) {
      const pb = bots[b.partner];
      const [px] = iso(pb.pos[0], pb.pos[1]);
      const dir = px > sx ? 1 : -1;
      const c = ((now - b.h5T) % 1100) / 1100;
      const k = c < 0.5 ? c * 2 : (1 - c) * 2;
      const hand: Pt = [sx + dir * (8 + 7 * k) * s, sy - (36 + 8 * k) * s];
      if (dir > 0) Rr = hand;
      else L = hand;
    }
    if (b.active && !b.tgt && !b.carry && mood === 'none' && b2key[i]) {
      const [kx, ky] = b2key[i];
      const reach = (hx: number, hy: number): Pt => {
        const dx = hx - sx;
        const dy = hy - (sy - 25 * s);
        const l = Math.hypot(dx, dy) || 1;
        const m = Math.min(l, 22 * s);
        return [sx + (dx / l) * m, sy - 25 * s + (dy / l) * m];
      };
      L = reach(kx - 5, ky + Math.sin(now * 0.04) * 1.6);
      Rr = reach(kx + 5, ky + Math.sin(now * 0.04 + 2) * 1.6);
    }
    const yawn = b.yawnT && now - b.yawnT < 1700;
    if (yawn) {
      const k = Math.sin(Math.min(1, (now - b.yawnT) / 1700) * Math.PI);
      L = [sx - 12 * s, sy - (26 + 14 * k) * s];
      Rr = [sx + 12 * s, sy - (26 + 14 * k) * s];
    }
    if (b.tapT && now - b.tapT < 1400 && bots[b.tapTo]) {
      const tb = bots[b.tapTo];
      const [tx, ty] = iso(tb.pos[0], tb.pos[1]);
      const dx = tx - sx;
      const dy = ty - 30 * s - (sy - 25 * s);
      const l = Math.hypot(dx, dy) || 1;
      const reach = Math.min(20 * s, l);
      Rr = [
        sx + 7 * s + (dx / l) * reach,
        sy - 25 * s + (dy / l) * reach + Math.sin(now * 0.045) * 2.4 * s,
      ];
    }
    arm(sx - 7.5 * s, L[0], L[1]);
    const g = x.createLinearGradient(sx - 8 * s, 0, sx + 8 * s, 0);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(1, '#E1E4EC');
    x.fillStyle = g;
    x.strokeStyle = '#171A21';
    x.lineWidth = 1.7 * s;
    RR(sx - 8.5 * s, sy - 30 * s, 17 * s, 19 * s, 6 * s);
    x.fill();
    x.stroke();
    x.fillStyle = `rgba(${col},.95)`;
    RR(sx - 5 * s, sy - 26 * s, 10 * s, 6.5 * s, 2 * s);
    x.fill();
    x.fillStyle = 'rgba(23,26,33,.6)';
    x.beginPath();
    x.arc(sx + 2.4 * s, sy - 22.8 * s, 1 * s, 0, 6.283);
    x.arc(sx - 0.6 * s, sy - 22.8 * s, 1 * s, 0, 6.283);
    x.fill();
    x.strokeStyle = 'rgba(23,26,33,.22)';
    x.lineWidth = 1 * s;
    x.beginPath();
    x.moveTo(sx - 7.5 * s, sy - 15.5 * s);
    x.lineTo(sx + 7.5 * s, sy - 15.5 * s);
    x.stroke();
    arm(sx + 7.5 * s, Rr[0], Rr[1]);
    x.fillStyle = `rgb(${col})`;
    x.beginPath();
    x.ellipse(sx - 10 * s, sy - 38 * s, 2.4 * s, 3.6 * s, 0, 0, 6.283);
    x.ellipse(sx + 10 * s, sy - 38 * s, 2.4 * s, 3.6 * s, 0, 0, 6.283);
    x.fill();
    const hg = x.createLinearGradient(0, sy - 47 * s, 0, sy - 30 * s);
    hg.addColorStop(0, '#FFFFFF');
    hg.addColorStop(1, '#E4E7EE');
    x.fillStyle = hg;
    x.strokeStyle = '#171A21';
    x.lineWidth = 1.7 * s;
    RR(sx - 9.5 * s, sy - 46 * s, 19 * s, 16 * s, 6.5 * s);
    x.fill();
    x.stroke();
    x.fillStyle = '#171A21';
    RR(sx - 7.4 * s, sy - 42.5 * s, 14.8 * s, 8 * s, 4 * s);
    x.fill();
    x.strokeStyle = 'rgba(255,255,255,.35)';
    x.lineWidth = 1 * s;
    x.beginPath();
    x.moveTo(sx - 5.5 * s, sy - 41.4 * s);
    x.lineTo(sx - 1.5 * s, sy - 41.4 * s);
    x.stroke();
    if (mood === 'sleep') {
      x.strokeStyle = '#9FF2DA';
      x.lineWidth = 1.3 * s;
      x.beginPath();
      x.moveTo(sx - 4.2 * s, sy - 38.5 * s);
      x.lineTo(sx - 1.3 * s, sy - 38.5 * s);
      x.moveTo(sx + 1.3 * s, sy - 38.5 * s);
      x.lineTo(sx + 4.2 * s, sy - 38.5 * s);
      x.stroke();
    } else if (yawn) {
      x.strokeStyle = '#9FF2DA';
      x.lineWidth = 1.3 * s;
      x.beginPath();
      x.moveTo(sx - 4.2 * s, sy - 39.5 * s);
      x.lineTo(sx - 1.3 * s, sy - 39 * s);
      x.moveTo(sx + 1.3 * s, sy - 39 * s);
      x.lineTo(sx + 4.2 * s, sy - 39.5 * s);
      x.stroke();
      const k = Math.sin(Math.min(1, (now - b.yawnT) / 1700) * Math.PI);
      x.fillStyle = '#9FF2DA';
      x.beginPath();
      x.ellipse(sx, sy - 36.3 * s, 1.6 * s, 0.6 * s + 1.4 * k * s, 0, 0, 6.283);
      x.fill();
    } else {
      const bl = Math.sin(now * 0.003 + i * 2) > 0.97 ? 0.4 : 1.7;
      x.fillStyle = '#9FF2DA';
      x.beginPath();
      x.ellipse(
        sx - 2.8 * s + b.face * 0.8 * s,
        sy - 38.5 * s,
        1.4 * s,
        bl * s,
        0,
        0,
        6.283,
      );
      x.ellipse(
        sx + 2.8 * s + b.face * 0.8 * s,
        sy - 38.5 * s,
        1.4 * s,
        bl * s,
        0,
        0,
        6.283,
      );
      x.fill();
    }
    x.strokeStyle = '#171A21';
    x.lineWidth = 1.4 * s;
    x.beginPath();
    x.moveTo(sx, sy - 46 * s);
    x.lineTo(sx, sy - 51 * s);
    x.stroke();
    const lit = b.say || b.active;
    if (lit) {
      x.fillStyle = `rgba(${col},.35)`;
      x.beginPath();
      x.arc(sx, sy - 52.5 * s, 5 * s, 0, 6.283);
      x.fill();
    }
    x.fillStyle = lit ? `rgb(${col})` : '#C9CDD7';
    x.beginPath();
    x.arc(sx, sy - 52.5 * s, 2.4 * s, 0, 6.283);
    x.fill();
    if (b.carry) {
      x.save();
      x.translate(Rr[0] + 3 * s, Rr[1] - 3 * s);
      x.rotate(-0.15);
      x.fillStyle = '#fff';
      x.strokeStyle = '#171A21';
      x.lineWidth = 1.2;
      x.fillRect(-5 * s, -7 * s, 11 * s, 13 * s);
      x.strokeRect(-5 * s, -7 * s, 11 * s, 13 * s);
      x.fillStyle = `rgb(${FAM.gourmand})`;
      x.fillRect(-3 * s, -4 * s, 7 * s, 1.8 * s);
      x.fillStyle = '#C9CDD7';
      x.fillRect(-3 * s, -0.5 * s, 7 * s, 1.3 * s);
      x.fillRect(-3 * s, 2.3 * s, 5 * s, 1.3 * s);
      x.restore();
    }
  }

  function avoid(X: number, Y: number, w: number, h: number) {
    for (let g = 0; g < 10; g++) {
      let hit = false;
      for (const r of PL) {
        if (
          X < r.x + r.w + 4 &&
          X + w + 4 > r.x &&
          Y < r.y + r.h + 4 &&
          Y + h + 4 > r.y
        ) {
          Y = r.y - h - 6;
          hit = true;
        }
      }
      if (!hit) break;
    }
    PL.push({ x: X, y: Y, w, h });
    return Y;
  }

  function petiteBulle(
    t: string,
    sx: number,
    sy: number,
    s: number,
    fond: string,
    bord: string,
    encre: string,
    alpha: number,
  ) {
    x.globalAlpha = alpha;
    x.font = 'italic 500 11.5px Figtree,sans-serif';
    const w = x.measureText(t).width + 16;
    const X = Math.max(6, Math.min(W - w - 6, sx - w / 2));
    const Y = avoid(X, sy - 80 * s, w, 22);
    x.fillStyle = fond;
    x.strokeStyle = bord;
    x.lineWidth = 1;
    RR(X, Y, w, 22, 11);
    x.fill();
    x.stroke();
    x.fillStyle = encre;
    x.fillText(t, X + 8, Y + 15);
    x.globalAlpha = 1;
  }

  function drawBot(b: Bot, i: number, now: number): Pt {
    const mood = moodOf(i);
    let [sx, sy] = iso(b.pos[0], b.pos[1]);
    if (mood === 'sleep') {
      sx += TW * 0.04;
      sy -= TH * 0.32;
    } else if (!b.tgt) sy -= Math.sin(now * 0.0032 + i * 1.3) * 0.9;
    const s = Math.max(0.95, TW / 64);
    const sw = b.tgt && mood !== 'stretch' ? Math.sin(b.phase) * 5 * s : 0;
    x.fillStyle = 'rgba(23,26,33,.12)';
    x.beginPath();
    x.ellipse(sx, sy, 12 * s, 4.5 * s, 0, 0, 6.283);
    x.fill();
    if (mood === 'sleep') {
      x.strokeStyle = '#2A2E38';
      x.lineWidth = 3.6 * s;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(sx - 2 * s, sy - 12 * s);
      x.lineTo(sx + 5 * s, sy - 11 * s);
      x.lineTo(sx + 5 * s, sy + 2 * s);
      x.moveTo(sx + 2.5 * s, sy - 12 * s);
      x.lineTo(sx + 9 * s, sy - 10 * s);
      x.lineTo(sx + 9 * s, sy + 3 * s);
      x.stroke();
      x.fillStyle = '#2A2E38';
      x.beginPath();
      x.ellipse(sx + 6 * s, sy + 2.8 * s, 3.2 * s, 1.6 * s, 0, 0, 6.283);
      x.ellipse(sx + 10 * s, sy + 3.8 * s, 3.2 * s, 1.6 * s, 0, 0, 6.283);
      x.fill();
    }
    x.save();
    if (mood === 'sleep') {
      const px = sx;
      const py = sy - 12 * s;
      x.translate(px, py);
      x.rotate(0.62 + 0.03 * Math.sin(now * 0.002 + i));
      x.translate(-px, -py);
    }
    drawBody(b, i, now, sx, sy, s, sw, mood);
    x.restore();
    if (mood === 'high5' && b.partner !== null && bots[b.partner]) {
      const c = ((now - b.h5T) % 1100) / 1100;
      if (c > 0.42 && c < 0.58) {
        const pb = bots[b.partner];
        const [px] = iso(pb.pos[0], pb.pos[1]);
        const mx = (sx + px) / 2;
        const my = sy - 46 * s;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * 6.283;
          const r = (6 + ((c - 0.42) / 0.16) * 10) * s;
          x.fillStyle = `rgb(${FAM[FK[k % 4]]})`;
          x.beginPath();
          x.arc(mx + Math.cos(a) * r, my + Math.sin(a) * r, 1.8 * s, 0, 6.283);
          x.fill();
        }
      }
    }
    if (mood === 'chat' && b.chat) {
      const per = 3200;
      const ph = ((((now - b.chatT) % per) + per) % per) / per;
      const idx = Math.floor((now - b.chatT) / per);
      if (now >= b.chatT && ph < 0.5) {
        const t =
          b.chat[((idx % b.chat.length) + b.chat.length) % b.chat.length];
        petiteBulle(
          t,
          sx,
          sy,
          s,
          '#fff',
          '#9AA0AE',
          '#3A3E4A',
          Math.min(1, ph * 10, (0.5 - ph) * 10),
        );
      }
    }
    if (mood === 'sleep') {
      for (let k = 0; k < 3; k++) {
        const t = (now * 0.0006 + k / 3 + i * 0.13) % 1;
        x.globalAlpha = 1 - t;
        x.fillStyle = '#4A4F5C';
        x.font = `700 ${10 + k * 3}px Figtree,sans-serif`;
        x.fillText(
          'z',
          sx + 6 * s + t * 14 * s + k * 4,
          sy - 46 * s - t * 26 * s,
        );
      }
      x.globalAlpha = 1;
    }
    if (mood === 'coffee') {
      const mx = sx + 13 * s;
      const my = sy - 21 * s;
      x.fillStyle = '#fff';
      x.strokeStyle = '#171A21';
      x.lineWidth = 1.3;
      x.fillRect(mx - 3.5 * s, my - 4 * s, 7 * s, 8 * s);
      x.strokeRect(mx - 3.5 * s, my - 4 * s, 7 * s, 8 * s);
      x.beginPath();
      x.arc(mx + 4.5 * s, my, 2.2 * s, -1.4, 1.4);
      x.stroke();
      x.strokeStyle = 'rgba(23,26,33,.35)';
      for (let k = 0; k < 2; k++) {
        x.beginPath();
        for (let y = 0; y < 10; y++) {
          const yy = my - 6 * s - y * 1.4 * s;
          const xx =
            mx -
            1.5 * s +
            k * 3 * s +
            Math.sin(now * 0.006 + y * 0.7 + k) * 1.4 * s;
          if (y) x.lineTo(xx, yy);
          else x.moveTo(xx, yy);
        }
        x.stroke();
      }
    }
    if (mood === 'grumble' && T.ronchon.length) {
      const cyc = Math.floor(now / 5200) % T.ronchon.length;
      const ph2 = (now % 5200) / 5200;
      if (ph2 < 0.55)
        petiteBulle(
          T.ronchon[cyc],
          sx,
          sy,
          s,
          '#F7F8FB',
          '#C9CDD7',
          '#5F6472',
          Math.min(1, ph2 * 8, (0.55 - ph2) * 8),
        );
    }
    return [sx, sy - 56 * s];
  }

  function bubble(t: string, bx: number, by: number, age: number) {
    x.globalAlpha = Math.min(1, age / 250);
    x.font = '600 12.5px Figtree,sans-serif';
    const w = Math.min(230, x.measureText(t).width + 20);
    const lines: string[] = [];
    let cur = '';
    for (const wd of t.split(' ')) {
      const tr = cur ? `${cur} ${wd}` : wd;
      if (x.measureText(tr).width > w - 20) {
        lines.push(cur);
        cur = wd;
      } else cur = tr;
    }
    lines.push(cur);
    const h = lines.length * 16 + 12;
    const X = Math.max(6, Math.min(W - w - 6, bx - w / 2));
    const Y = avoid(X, by - h - 8, w, h + 8);
    x.fillStyle = '#fff';
    x.strokeStyle = '#171A21';
    x.lineWidth = 1.4;
    RR(X, Y, w, h, 10);
    x.fill();
    x.stroke();
    x.beginPath();
    x.moveTo(bx - 6, Y + h - 0.5);
    x.lineTo(bx, Y + h + 7);
    x.lineTo(bx + 6, Y + h - 0.5);
    x.fillStyle = '#fff';
    x.fill();
    x.stroke();
    if (Y + h + 7 < by - 3) {
      x.setLineDash([2, 3]);
      x.beginPath();
      x.moveTo(bx, Y + h + 7);
      x.lineTo(bx, by - 2);
      x.stroke();
      x.setLineDash([]);
    }
    x.fillStyle = '#171A21';
    lines.forEach((l, k) => x.fillText(l, X + 10, Y + 20 + k * 16));
    x.globalAlpha = 1;
  }

  function image(now: number) {
    if (!W) return;
    PL = [];
    x.clearRect(0, 0, W, H);
    room(now);
    feet = feet.filter((f) => now - f.t < 5600);
    for (const f of feet) {
      const a = 1 - (now - f.t) / 5600;
      const [fx, fy] = iso(f.x, f.y);
      x.fillStyle = `rgba(${f.c},${0.75 * a})`;
      x.beginPath();
      x.ellipse(fx, fy, 3.6, 1.9, f.r, 0, 6.283);
      x.fill();
    }
    bots.forEach((b, i) => {
      if (!b.tgt) return;
      const dx = b.tgt[0] - b.pos[0];
      const dy = b.tgt[1] - b.pos[1];
      const d = Math.hypot(dx, dy);
      const sp = reduit ? d : 0.022;
      if (d <= sp) {
        b.pos = [...b.tgt];
        b.tgt = null;
        const f = b.onArrive;
        b.onArrive = null;
        f?.();
        return;
      }
      b.pos[0] += (dx / d) * sp;
      b.pos[1] += (dy / d) * sp;
      b.phase += 0.32;
      b.dist += sp;
      b.face = dx - dy >= 0 ? 1 : -1;
      if (b.dist - b.foot > 0.2) {
        b.foot = b.dist;
        const side = (Math.round(b.foot / 0.2) % 2 ? 1 : -1) * 0.07;
        feet.push({
          x: b.pos[0] + (-dy / d) * side,
          y: b.pos[1] + (dx / d) * side,
          t: now,
          r: Math.atan2(dy, dx) * 0.5,
          c: TEINTES[i],
        });
      }
    });
    const items: { z: number; f: () => void }[] = [];
    BUREAUX.forEach((d, i) =>
      items.push({ z: d[0] + d[1] + 0.9, f: () => drawDesk(i, now) }),
    );
    const heads: Pt[] = [];
    bots.forEach((b, i) =>
      items.push({
        z: b.pos[0] + b.pos[1],
        f: () => {
          heads[i] = drawBot(b, i, now);
        },
      }),
    );
    items.sort((a, b) => a.z - b.z).forEach((it) => it.f());
    BUREAUX.forEach((_, i) => drawDeskLabel(i, now));
    bots.forEach((b, i) => {
      if (b.say && heads[i])
        bubble(b.say, heads[i][0], heads[i][1], now - b.sayT);
    });
  }

  reset();
  return {
    taille(w, h) {
      W = w;
      H = h;
      TW = Math.min(W / 11.6, 92);
      TH = TW / 2;
      ox = W / 2 - ((4.6 - 3.6) * TW) / 2;
      oy = Math.max(4.6 * TH, H / 2 - 3.4 * TH);
    },
    etape(i) {
      cible = Math.min(i, n);
      avancer();
    },
    rejouer() {
      reset();
      const c = cible;
      cible = -1;
      enCours = false;
      later(() => {
        cible = c;
        avancer();
      }, 600);
    },
    image,
  };
}
