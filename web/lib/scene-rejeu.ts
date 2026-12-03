import type { Courbe } from './rejeu';
import { teinte } from './teinte';

// Courbes « Rejouer la tendance » de la maquette finale (canvas c-rp et c-mini
// de kit/prototype-html/sillage.html, drawRP et drawMini), sur les vraies
// séries Google Trends du service Data : une série par pays, jamais
// additionnées ni moyennées (contrat v0.3).

export type SerieRejeu = {
  nom: string;
  // Couleur « r,g,b »
  col: string;
  // Valeur à chaque mois de la frise ; null = pas de relevé
  valeurs: (number | null)[];
};

// Les valeurs d'une série du contrat, calées sur les mois de la frise
export function valeursSur(
  points: { date: string; indice: number }[],
  frise: string[],
): (number | null)[] {
  const par = new Map(points.map((p) => [p.date, p.indice]));
  return frise.map((m) => par.get(m) ?? null);
}

// Les mois de la frise : ceux de toutes les séries, dans l'ordre
export function frise(c: Courbe): string[] {
  const tous = c.pays.flatMap((s) => s.points.map((p) => p.date));
  for (const s of c.comparaison?.pays ?? [])
    tous.push(...s.points.map((p) => p.date));
  return [...new Set(tous)].sort();
}

const v = (s: SerieRejeu, i: number) => s.valeurs[i] ?? 0;

// Les quatre chiffres sous les filtres : valeur à la date, variation sur la
// période, point le plus haut (US-55)
export function chiffresRejeu(
  s: SerieRejeu,
  a: number,
  m: number,
): {
  valeur: number | null;
  variation: number | null;
  haut: number | null;
  mHaut: number;
} {
  let pk = a;
  let pv = -1;
  for (let i = a; i <= m; i++) {
    const x = s.valeurs[i];
    if (x != null && x > pv) {
      pv = x;
      pk = i;
    }
  }
  const v0 = s.valeurs[a];
  const v1 = s.valeurs[m];
  return {
    valeur: v1 ?? null,
    variation: v0 && v1 != null ? Math.round((v1 / v0 - 1) * 100) : null,
    haut: pv < 0 ? null : pv,
    mHaut: pk,
  };
}

function rr(
  q: CanvasRenderingContext2D,
  X: number,
  Y: number,
  w: number,
  h: number,
  r: number,
) {
  q.beginPath();
  if (q.roundRect) q.roundRect(X, Y, w, h, r);
  else q.rect(X, Y, w, h);
}

// drawRP : la période [F, M], les poignées a (début) et m (fin)
export function dessinerRejeu(
  q: CanvasRenderingContext2D,
  w: number,
  h: number,
  o: {
    series: SerieRejeu[];
    F: number;
    M: number;
    a: number;
    m: number;
    unite: string;
    // Libellé court d'un mois de la frise (« nov. 25 ») et long (« nov. 2025 »)
    court: (i: number) => string;
    long: (i: number) => string;
    vide?: string;
  },
): void {
  const { series: ser, F, M, a, m } = o;
  let vmax = 0;
  ser.forEach((s) => {
    for (let i = F; i <= M; i++) vmax = Math.max(vmax, v(s, i));
  });
  vmax = vmax * 1.12 || 1;
  const L = 54;
  const Rr = 16;
  const T = 26;
  const B = 30;
  const X = (i: number) => L + ((i - F) / Math.max(1, M - F)) * (w - L - Rr);
  const Y = (val: number) => T + (1 - val / vmax) * (h - T - B);
  q.clearRect(0, 0, w, h);
  q.font = '11px "IBM Plex Mono",monospace';
  q.textBaseline = 'middle';
  for (let k = 0; k <= 4; k++) {
    const val = (vmax * k) / 4;
    const yy = Y(val);
    q.strokeStyle = teinte('#36393E');
    q.lineWidth = 1;
    q.beginPath();
    q.moveTo(L, yy);
    q.lineTo(w - Rr, yy);
    q.stroke();
    q.fillStyle = teinte('#A8ACB3');
    q.textAlign = 'right';
    q.fillText(String(Math.round(val)), L - 8, yy);
  }
  const step = M - F <= 12 ? 2 : M - F <= 24 ? 4 : 12;
  q.fillStyle = teinte('#A8ACB3');
  for (let i = F; i <= M; i++) {
    if ((i - F) % step && i !== M) continue;
    q.textAlign = i === M ? 'right' : i === F ? 'left' : 'center';
    q.fillText(o.court(i), i === M ? X(i) + 4 : X(i), h - 12);
  }
  q.save();
  q.translate(14, T + (h - T - B) / 2);
  q.rotate(-Math.PI / 2);
  q.textAlign = 'center';
  q.fillText(o.unite, 0, 0);
  q.restore();
  if (!ser.length) {
    q.fillStyle = teinte('#A8ACB3');
    q.font = '600 13px Figtree,sans-serif';
    q.textAlign = 'center';
    q.fillText(o.vide ?? '', L + (w - L - Rr) / 2, T + (h - T - B) / 2);
    q.textAlign = 'left';
    q.textBaseline = 'alphabetic';
    return;
  }
  ser.forEach((s, si) => {
    const dash = si > 0;
    const seg = (i0: number, i1: number) => {
      q.beginPath();
      let debut = true;
      for (let i = i0; i <= i1; i++) {
        const val = s.valeurs[i];
        if (val == null) continue;
        if (debut) q.moveTo(X(i), Y(val));
        else q.lineTo(X(i), Y(val));
        debut = false;
      }
    };
    if (!dash) {
      seg(a, m);
      q.lineTo(X(m), Y(0));
      q.lineTo(X(a), Y(0));
      q.closePath();
      q.fillStyle = `rgba(${s.col},.16)`;
      q.fill();
    }
    seg(a, m);
    q.strokeStyle = `rgb(${s.col})`;
    q.lineWidth = dash ? 2 : 3;
    q.setLineDash(dash ? [6, 5] : []);
    q.stroke();
    q.setLineDash([2, 4]);
    q.strokeStyle = `rgba(${s.col},.3)`;
    q.lineWidth = 1.5;
    if (a > F) {
      seg(F, a);
      q.stroke();
    }
    if (m < M) {
      seg(m, M);
      q.stroke();
    }
    q.setLineDash([]);
  });
  if (a > F) {
    q.fillStyle = teinte('rgba(247,247,248,.65)');
    q.fillRect(L, T - 6, X(a) - L, h - B - T + 6);
    q.strokeStyle = teinte('#E0E1E4');
    q.lineWidth = 1.2;
    q.setLineDash([3, 3]);
    q.beginPath();
    q.moveTo(X(a), T - 6);
    q.lineTo(X(a), h - B);
    q.stroke();
    q.setLineDash([]);
    ser.forEach((s) => {
      q.beginPath();
      q.arc(X(a), Y(v(s, a)), 4, 0, 6.283);
      q.fillStyle = teinte('#2B2D31');
      q.fill();
      q.lineWidth = 2;
      q.strokeStyle = `rgb(${s.col})`;
      q.stroke();
    });
  }
  const cx = X(m);
  q.strokeStyle = teinte('#E0E1E4');
  q.lineWidth = 1.2;
  q.beginPath();
  q.moveTo(cx, T - 6);
  q.lineTo(cx, h - B);
  q.stroke();
  ser.forEach((s) => {
    q.beginPath();
    q.arc(cx, Y(v(s, m)), 5, 0, 6.283);
    q.fillStyle = teinte('#2B2D31');
    q.fill();
    q.lineWidth = 2.5;
    q.strokeStyle = `rgb(${s.col})`;
    q.stroke();
  });
  const lab = o.long(m);
  q.font = '700 12px Figtree,sans-serif';
  const tw = q.measureText(lab).width + 16;
  const tx = Math.max(L, Math.min(w - Rr - tw, cx - tw / 2));
  q.fillStyle = teinte('#E0E1E4');
  rr(q, tx, 2, tw, 20, 10);
  q.fill();
  q.fillStyle = teinte('#2B2D31');
  q.textAlign = 'center';
  q.fillText(lab, tx + tw / 2, 12);
  q.textAlign = 'left';
  q.textBaseline = 'alphabetic';
}

// La poignée la plus proche du clic sur la courbe, et sa nouvelle position
export function choixPoignee(
  t: number,
  F: number,
  M: number,
  a: number,
  m: number,
): { poignee: 'debut' | 'fin'; i: number } {
  const i = Math.round(F + Math.max(0, Math.min(1, t)) * (M - F));
  return {
    poignee: Math.abs(i - a) < Math.abs(i - m) ? 'debut' : 'fin',
    i,
  };
}

// drawMini : les 12 derniers mois de la série, aire et trait
export function dessinerMini(
  q: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: SerieRejeu,
  debut: string,
  fin: string,
): void {
  const n = s.valeurs.length;
  const F = Math.max(0, n - 13);
  const M = n - 1;
  const max = Math.max(1, ...s.valeurs.slice(F).map((x) => x ?? 0));
  const X = (i: number) => ((i - F) / Math.max(1, M - F)) * (w - 8) + 4;
  const Y = (val: number) => h - 14 - (val / max) * 0.8 * (h - 24);
  q.clearRect(0, 0, w, h);
  q.strokeStyle = teinte('#36393E');
  q.lineWidth = 1;
  [0, 0.5, 1].forEach((k) => {
    const yy = h - 14 - k * 0.8 * (h - 24);
    q.beginPath();
    q.moveTo(0, yy);
    q.lineTo(w, yy);
    q.stroke();
  });
  const trace = () => {
    q.beginPath();
    for (let i = F; i <= M; i++) {
      const a = X(i);
      const b = Y(s.valeurs[i] ?? 0);
      if (i > F) q.lineTo(a, b);
      else q.moveTo(a, b);
    }
  };
  trace();
  q.lineTo(X(M), h - 14);
  q.lineTo(X(F), h - 14);
  q.closePath();
  q.fillStyle = `rgba(${s.col},.18)`;
  q.fill();
  trace();
  q.strokeStyle = `rgb(${s.col})`;
  q.lineWidth = 2.4;
  q.stroke();
  q.fillStyle = teinte('#A8ACB3');
  q.font = '10px "IBM Plex Mono",monospace';
  q.textAlign = 'left';
  q.fillText(debut, 2, h - 2);
  q.textAlign = 'right';
  q.fillText(fin, w - 2, h - 2);
  q.textAlign = 'left';
}
