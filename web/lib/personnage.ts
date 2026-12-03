import { teinte } from './teinte';
// Personnages des agents de la maquette finale (drawBody et drawSolo de
// kit/prototype-html/sillage.html) : un flacon animé par agent, sa forme, sa
// teinte, ses bras, son visage, son liquide qui ondule et scintille.

// Forme de chaque agent du contrat Data, reprises de l'agent de la
// maquette qui fait le même travail
export const FORMES: Record<string, { forme: number }> = {
  Veilleur: { forme: 0 },
  Extracteur: { forme: 1 },
  Sceptique: { forme: 2 },
  Acheteur: { forme: 3 },
  'Traducteur olfactif': { forme: 3 },
  Historien: { forme: 4 },
  Cartographe: { forme: 4 },
  Stratège: { forme: 5 },
};

export const formeDe = (nom: string) => FORMES[nom] ?? { forme: 1 };

type Humeur = 'none' | 'stretch';

function rr(
  x: CanvasRenderingContext2D,
  X: number,
  Y: number,
  w: number,
  h: number,
  r: number,
) {
  if (x.roundRect) x.roundRect(X, Y, w, h, r);
  else x.rect(X, Y, w, h);
}

// drawBody : le flacon debout en (sx, sy), à l'échelle s ; sw balance les jambes
export function dessinerCorps(
  x: CanvasRenderingContext2D,
  i: number,
  col: string,
  now: number,
  sx: number,
  sy: number,
  s: number,
  sw: number,
  mood: Humeur,
): void {
  x.lineCap = 'round';
  x.lineJoin = 'round';
  // jambes
  x.strokeStyle = teinte('#B0B4BB');
  x.lineWidth = 3 * s;
  x.beginPath();
  x.moveTo(sx - 4.5 * s, sy - 8 * s);
  x.lineTo(sx - 4.5 * s + sw * 0.6, sy - 2 * s);
  x.moveTo(sx + 4.5 * s, sy - 8 * s);
  x.lineTo(sx + 4.5 * s - sw * 0.6, sy - 2 * s);
  x.stroke();
  x.fillStyle = teinte('#B0B4BB');
  x.beginPath();
  x.ellipse(sx - 4.5 * s + sw * 0.6, sy - 1.6 * s, 3 * s, 1.6 * s, 0, 0, 6.283);
  x.ellipse(sx + 4.5 * s - sw * 0.6, sy - 1.6 * s, 3 * s, 1.6 * s, 0, 0, 6.283);
  x.fill();
  // bras
  let L = [sx - 14 * s - sw * 0.5, sy - 14 * s];
  let R = [sx + 14 * s + sw * 0.5, sy - 14 * s];
  const shY = sy - 24 * s;
  if (mood === 'stretch') {
    const up = Math.sin(now * 0.004 + i) * 3 * s;
    L = [sx - 13 * s, sy - 44 * s - up];
    R = [sx + 13 * s, sy - 44 * s + up];
  }
  const arm = (fx: number, tx: number, ty: number) => {
    x.strokeStyle = teinte('#D8DADD');
    x.lineWidth = 2.4 * s;
    x.beginPath();
    x.moveTo(fx, shY);
    x.quadraticCurveTo((fx + tx) / 2, (shY + ty) / 2 + 3 * s, tx, ty);
    x.stroke();
    x.fillStyle = teinte('#D8DADD');
    x.lineWidth = 1.2 * s;
    x.beginPath();
    x.arc(tx, ty, 2.6 * s, 0, 6.283);
    x.fill();
    x.stroke();
  };
  // silhouette : une forme par agent
  const T = [34, 42, 33, 42, 38, 36][i] * s;
  const top = sy - T;
  const bot = sy - 7 * s;
  const shape = () => {
    x.beginPath();
    if (i === 0) x.arc(sx, sy - 20.5 * s, 13.5 * s, 0, 6.283);
    else if (i === 1) rr(x, sx - 8.5 * s, top, 17 * s, bot - top, 5 * s);
    else if (i === 2) rr(x, sx - 12.5 * s, top, 25 * s, bot - top, 3.5 * s);
    else if (i === 3) {
      x.moveTo(sx, top);
      x.bezierCurveTo(
        sx + 4 * s,
        top + 9 * s,
        sx + 13 * s,
        bot - 16 * s,
        sx + 13 * s,
        bot - 9 * s,
      );
      x.bezierCurveTo(
        sx + 13 * s,
        bot,
        sx - 13 * s,
        bot,
        sx - 13 * s,
        bot - 9 * s,
      );
      x.bezierCurveTo(
        sx - 13 * s,
        bot - 16 * s,
        sx - 4 * s,
        top + 9 * s,
        sx,
        top,
      );
    } else if (i === 4) {
      const r = 12.5 * s;
      const cy = sy - 22 * s;
      for (let k = 0; k < 8; k++) {
        const a = Math.PI / 8 + (k * Math.PI) / 4;
        const px = sx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r * 1.15;
        if (k) x.lineTo(px, py);
        else x.moveTo(px, py);
      }
      x.closePath();
    } else {
      x.moveTo(sx - 8 * s, top);
      x.lineTo(sx + 8 * s, top);
      x.lineTo(sx + 14 * s, bot - 3 * s);
      x.quadraticCurveTo(sx + 14 * s, bot, sx + 11 * s, bot);
      x.lineTo(sx - 11 * s, bot);
      x.quadraticCurveTo(sx - 14 * s, bot, sx - 14 * s, bot - 3 * s);
      x.closePath();
    }
  };
  arm(sx - 8 * s, L[0], L[1]);
  // verre, liquide, reflet
  x.save();
  shape();
  x.fillStyle = teinte('rgba(212,214,218,.14)');
  x.fill();
  x.clip();
  const lvl = bot - (bot - top) * (0.48 + 0.06 * Math.sin(now * 0.002 + i));
  const wv = Math.sin(now * 0.006 + i) * 1.4 * s;
  x.fillStyle = `rgba(${col},.9)`;
  x.beginPath();
  x.moveTo(sx - 20 * s, lvl + wv);
  x.quadraticCurveTo(sx, lvl - wv * 2, sx + 20 * s, lvl + wv);
  x.lineTo(sx + 20 * s, sy + 4 * s);
  x.lineTo(sx - 20 * s, sy + 4 * s);
  x.closePath();
  x.fill();
  const lg = x.createLinearGradient(0, lvl, 0, bot);
  lg.addColorStop(0, 'rgba(255,255,255,.28)');
  lg.addColorStop(0.35, 'rgba(255,255,255,0)');
  x.fillStyle = lg;
  x.fillRect(sx - 20 * s, lvl - 4 * s, 40 * s, bot - lvl + 8 * s);
  x.save();
  x.globalCompositeOperation = 'lighter';
  const band = ((now * 0.03 + i * 23) % 60) * s - 20 * s;
  const bg = x.createLinearGradient(sx + band - 6 * s, 0, sx + band + 6 * s, 0);
  bg.addColorStop(0, 'rgba(255,255,255,0)');
  bg.addColorStop(0.5, 'rgba(255,255,255,.32)');
  bg.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = bg;
  x.fillRect(sx + band - 6 * s, lvl, 12 * s, bot - lvl + 4 * s);
  for (let k = 0; k < 6; k++) {
    const tw = (Math.sin(now * 0.005 + k * 1.9 + i * 2.3) + 1) / 2;
    if (tw < 0.35) continue;
    const px = sx + (((k * 37 + i * 11) % 17) / 17 - 0.5) * 18 * s;
    const py =
      lvl + 3 * s + (((k * 53 + i * 7) % 13) / 13) * (bot - lvl - 5 * s);
    const r = (0.8 + tw * 1.6) * s;
    x.fillStyle = `rgba(255,255,255,${tw * 0.9})`;
    x.beginPath();
    x.moveTo(px, py - r * 2);
    x.lineTo(px + r * 0.45, py - r * 0.45);
    x.lineTo(px + r * 2, py);
    x.lineTo(px + r * 0.45, py + r * 0.45);
    x.lineTo(px, py + r * 2);
    x.lineTo(px - r * 0.45, py + r * 0.45);
    x.lineTo(px - r * 2, py);
    x.lineTo(px - r * 0.45, py - r * 0.45);
    x.closePath();
    x.fill();
  }
  x.restore();
  x.fillStyle = 'rgba(255,255,255,.55)';
  x.fillRect(sx - 9 * s, top + 3 * s, 2.4 * s, (bot - top) * 0.62);
  x.restore();
  shape();
  x.save();
  x.shadowColor = `rgba(${col},.85)`;
  x.shadowBlur = 12 * s;
  x.strokeStyle = `rgba(${col},.5)`;
  x.lineWidth = 2 * s;
  x.stroke();
  x.restore();
  shape();
  x.strokeStyle = teinte('#D8DADD');
  x.lineWidth = 1.5 * s;
  x.stroke();
  // goulot et bouchon
  x.fillStyle = teinte('rgba(212,214,218,.25)');
  x.strokeStyle = teinte('#D8DADD');
  x.lineWidth = 1.5 * s;
  const nTop = (i === 0 ? sy - 34 * s : top) - 5 * s;
  x.fillRect(sx - 3.6 * s, nTop, 7.2 * s, 5.5 * s);
  x.strokeRect(sx - 3.6 * s, nTop, 7.2 * s, 5.5 * s);
  if (i === 5) {
    x.fillStyle = '#FFC93C';
    x.beginPath();
    x.moveTo(sx - 8 * s, nTop);
    x.lineTo(sx - 8 * s, nTop - 7 * s);
    x.lineTo(sx - 4 * s, nTop - 4 * s);
    x.lineTo(sx, nTop - 9 * s);
    x.lineTo(sx + 4 * s, nTop - 4 * s);
    x.lineTo(sx + 8 * s, nTop - 7 * s);
    x.lineTo(sx + 8 * s, nTop);
    x.closePath();
    x.fill();
    x.stroke();
  } else if (i === 3) {
    x.fillStyle = `rgb(${col})`;
    x.beginPath();
    x.ellipse(sx, nTop - 5 * s, 6 * s, 6 * s, 0, 0, 6.283);
    x.fill();
    x.stroke();
    x.strokeStyle = teinte('#D8DADD');
    x.beginPath();
    x.moveTo(sx, nTop - 0.5 * s);
    x.lineTo(sx, nTop + 1 * s);
    x.stroke();
  } else {
    x.fillStyle = i === 2 ? '#7A5A66' : '#60656F';
    x.beginPath();
    rr(
      x,
      sx - (i === 2 ? 7 : 5.5) * s,
      nTop - 7 * s,
      (i === 2 ? 14 : 11) * s,
      7 * s,
      2 * s,
    );
    x.fill();
  }
  arm(sx + 8 * s, R[0], R[1]);
  // visage
  const ey = sy - (i === 0 ? 24 : 26) * s;
  const mx = sx + 0.8 * s;
  x.strokeStyle = teinte('#F4F5F6');
  x.fillStyle = teinte('#F4F5F6');
  x.lineWidth = 1.4 * s;
  const bl = Math.sin(now * 0.003 + i * 2) > 0.97 ? 0.35 : 1.9;
  x.beginPath();
  x.ellipse(mx - 3.6 * s, ey, 1.35 * s, bl * s, 0, 0, 6.283);
  x.ellipse(mx + 3.6 * s, ey, 1.35 * s, bl * s, 0, 0, 6.283);
  x.fill();
  const my = ey + 5 * s;
  x.beginPath();
  x.arc(mx, my - 1.6 * s, 2.6 * s, 0.25 * Math.PI, 0.75 * Math.PI);
  x.stroke();
  x.fillStyle = 'rgba(244,166,183,.55)';
  x.beginPath();
  x.ellipse(mx - 6.4 * s, my - 1 * s, 1.8 * s, 1.1 * s, 0, 0, 6.283);
  x.ellipse(mx + 6.4 * s, my - 1 * s, 1.8 * s, 1.1 * s, 0, 0, 6.283);
  x.fill();
}

// drawSolo : le flacon seul, avec son ombre ; il danse au survol
export function dessinerSolo(
  x: CanvasRenderingContext2D,
  i: number,
  col: string,
  now: number,
  cx: number,
  cy: number,
  s: number,
  danse: boolean,
  // Pose imposée : la carte passe « none », le panneau laisse étirer les bras
  md?: Humeur,
): void {
  const by = danse ? (-Math.abs(Math.sin(now * 0.006 + i)) * 9 * s) / 2.4 : 0;
  const rot = danse ? Math.sin(now * 0.003 + i) * 0.1 : 0;
  const sw = danse ? Math.sin(now * 0.012 + i) * 4 * s : 0;
  x.fillStyle = 'rgba(0,0,0,.28)';
  x.beginPath();
  x.ellipse(cx, cy, 13 * s, 4.5 * s, 0, 0, 6.283);
  x.fill();
  x.save();
  x.translate(cx, cy + by);
  x.rotate(rot);
  x.translate(-cx, -cy);
  dessinerCorps(
    x,
    i,
    col,
    now,
    cx,
    cy,
    s,
    sw,
    md ?? (danse ? 'stretch' : 'none'),
  );
  x.restore();
}

// Le flacon du panneau de détail (#c-solo) : il danse, entouré de six grains
export function dessinerScene(
  x: CanvasRenderingContext2D,
  w: number,
  h: number,
  i: number,
  col: string,
  now: number,
): void {
  x.clearRect(0, 0, w, h);
  const s = Math.min(w, h) / 58;
  for (let k = 0; k < 6; k++) {
    const a = now * 0.0012 + k * 1.05;
    const r = Math.min(w, h) * 0.38;
    x.fillStyle = `rgba(${col},${0.35 + 0.35 * Math.sin(now * 0.004 + k)})`;
    x.beginPath();
    x.arc(
      w / 2 + Math.cos(a) * r,
      h * 0.5 + Math.sin(a) * r * 0.55,
      2 + 1.5 * Math.sin(now * 0.005 + k),
      0,
      6.283,
    );
    x.fill();
  }
  dessinerSolo(x, i, col, now, w / 2, h * 0.86, s, true);
}
