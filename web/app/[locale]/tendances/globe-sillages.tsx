'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef } from 'react';
import { useTd } from '@/lib/traduction';
import type { TendanceResume } from '@/lib/api';
import { mouvementReduit } from '@/lib/canvas-anime';
import { trajet, villeDe } from '@/lib/catalogue';
import {
  couleurFamille,
  ETEINT,
  LEGENDE_FAMILLES,
  libelleFamille,
} from '@/lib/famille';
import {
  pointsDeTerreColores,
  projeter,
  routesSillages,
  slerp,
  vec,
  VILLES,
  type PointTerre,
  type Route,
  type Vec3,
} from '@/lib/globe';
import { ajusterCanvas, Poudre } from '@/lib/poudre';

const D = Math.PI / 180;

// Couleurs vives des familles : la zone de départ et d'arrivée s'allume
const VIVES: Record<string, string> = {
  gourmand: '240,160,20',
  fruite: '236,86,128',
  vert: '30,178,124',
  floral: '96,116,242',
};

// Étiquettes décalées pour ne pas se chevaucher en Europe
const DECALAGE: Record<string, [number, number] | undefined> = {
  Londres: [-1, -24],
  Paris: [-1, 2],
  Berlin: [10, -4],
};

type Etat = {
  routes: (Route & { zone?: PointTerre[]; zoneB?: PointTerre[] })[];
  visibles: Set<string>;
  villes: Set<string>;
  villesVisibles: Set<string>;
  cible: [number, number] | null;
};

// Globe des sillages du design (canvas c-glob) : chaque tendance part de son
// premier marché et laisse une traînée de poudre à la couleur de sa famille
// vers les marchés qu'elle touche. Le globe tourne seul, et à la souris.
export function GlobeSillages({
  toutes,
  visibles,
  cible,
  children,
}: {
  toutes: TendanceResume[];
  visibles: TendanceResume[];
  cible: [number, number] | null;
  // Légende de la tendance survolée (US-41), dans la boîte du globe
  children?: React.ReactNode;
}) {
  const t = useTranslations();
  const td = useTd();
  const refGlobe = useRef<HTMLCanvasElement>(null);
  const refPoudre = useRef<HTMLCanvasElement>(null);
  const refBoite = useRef<HTMLDivElement>(null);

  // Ce que la boucle dessine, mis à jour sans la relancer
  const etat = useRef<Etat>({
    routes: [],
    visibles: new Set(),
    villes: new Set(),
    villesVisibles: new Set(),
    cible: null,
  });
  const routes = useMemo(
    () =>
      routesSillages(
        toutes.map((x) => ({
          ...x,
          ...trajet(x),
          prochains: x.prochains.map(villeDe),
        })),
      ),
    [toutes],
  );
  useEffect(() => {
    const villesDe = (l: TendanceResume[]) =>
      new Set(
        l.flatMap((x) => {
          const { depart, arrivees } = trajet(x);
          return [depart, ...arrivees, ...x.prochains.map(villeDe)].filter(
            (v): v is string => v !== null,
          );
        }),
      );
    etat.current = {
      routes,
      visibles: new Set(visibles.map((x) => x.slug)),
      villes: villesDe(toutes),
      villesVisibles: villesDe(visibles),
      cible,
    };
  }, [routes, toutes, visibles, cible]);

  useEffect(() => {
    const c = refGlobe.current;
    const cp = refPoudre.current;
    const boite = refBoite.current;
    const x0 = c?.getContext('2d');
    const xp = cp?.getContext('2d');
    if (!c || !cp || !boite || !x0 || !xp) return;
    const x: CanvasRenderingContext2D = x0;
    const reduit = mouvementReduit();
    const terre = pointsDeTerreColores();
    let W = 0;
    let H = 0;
    let R = 0;
    let cx = 0;
    let cy = 0;
    let lonC = 32;
    let latC = 30;
    let P: Poudre | null = null;
    let glisse: { x: number; y: number; lo: number; la: number } | null = null;
    const t0 = performance.now();
    const eclats = new Set<string>();
    const p = (v: Vec3, k = 1) => projeter(v, lonC, latC, cx, cy, R, k);

    const preparer = () => {
      const tg = ajusterCanvas(c);
      const tp = ajusterCanvas(cp);
      if (!tg || !tp) return;
      ({ w: W, h: H } = tg);
      R = Math.min(W, H) * 0.41;
      cx = W / 2;
      cy = H / 2 + 4;
      P = new Poudre(xp, tp.w, tp.h, {
        clear: true,
        max: 900,
        rmax: 1.1,
        rmin: 0.4,
        decay: 0.95,
      });
    };

    // Trace le grand cercle de A vers B jusqu'à la fraction fin, en arc
    const arc = (A: Vec3, B: Vec3, fin: number, pas: number) => {
      x.beginPath();
      let trace = false;
      for (let s = 0; s <= fin + 1e-6; s += pas) {
        const u = Math.min(s, fin);
        const [px, py, d] = p(slerp(A, B, u), 1 + 0.16 * Math.sin(Math.PI * u));
        if (d < -0.05) {
          trace = false;
          continue;
        }
        if (trace) x.lineTo(px, py);
        else x.moveTo(px, py);
        trace = true;
      }
    };

    const zoneAutour = (V: Vec3, rayon: number) =>
      terre.filter(
        (q) =>
          q.v[0] * V[0] + q.v[1] * V[1] + q.v[2] * V[2] > Math.cos(rayon * D),
      );

    function image(now: number) {
      if (!P) return;
      const e = etat.current;
      if (!glisse) {
        if (e.cible) {
          const dy = ((((e.cible[1] - lonC) % 360) + 540) % 360) - 180;
          lonC += dy * 0.05;
          latC += (e.cible[0] - latC) * 0.05;
        } else if (!reduit) lonC += 0.05;
      }
      x.clearRect(0, 0, W, H);

      // Atmosphère, océan et méridiens
      const at = x.createRadialGradient(cx, cy, R * 0.95, cx, cy, R * 1.14);
      at.addColorStop(0, 'rgba(172,176,183,.45)');
      at.addColorStop(1, 'rgba(43,45,49,0)');
      x.fillStyle = at;
      x.beginPath();
      x.arc(cx, cy, R * 1.14, 0, 6.283);
      x.fill();
      const g = x.createRadialGradient(
        cx - R * 0.4,
        cy - R * 0.45,
        R * 0.05,
        cx,
        cy,
        R,
      );
      g.addColorStop(0, '#575C65');
      g.addColorStop(0.55, '#3A3D42');
      g.addColorStop(1, '#2B2D31');
      x.fillStyle = g;
      x.beginPath();
      x.arc(cx, cy, R, 0, 6.283);
      x.fill();
      x.strokeStyle = 'rgba(180,183,190,.10)';
      x.lineWidth = 0.7;
      const ligne = (pts: Vec3[]) => {
        x.beginPath();
        let st = false;
        for (const v of pts) {
          const [px, py, d] = p(v);
          if (d <= 0) {
            st = false;
            continue;
          }
          if (st) x.lineTo(px, py);
          else x.moveTo(px, py);
          st = true;
        }
        x.stroke();
      };
      for (let la = -60; la <= 60; la += 30) {
        const pts: Vec3[] = [];
        for (let lo = -180; lo <= 180; lo += 4) pts.push(vec(la, lo));
        ligne(pts);
      }
      for (let lo = -180; lo < 180; lo += 30) {
        const pts: Vec3[] = [];
        for (let la = -80; la <= 80; la += 4) pts.push(vec(la, lo));
        ligne(pts);
      }
      for (const q of terre) {
        const [px, py, d] = p(q.v);
        if (d <= 0) continue;
        // Terres en points bleu nuit, comme la maquette finale (thème graphite)
        const sh = 0.45 + 0.4 * d;
        const gv = (q.c[0] + q.c[1] + q.c[2]) / 3;
        x.fillStyle = `rgb(${((60 + gv * 0.18) * sh) | 0},${((88 + gv * 0.22) * sh) | 0},${((130 + gv * 0.28) * sh) | 0})`;
        const s = 1.6 + 1.5 * d;
        x.fillRect(px - s / 2, py - s / 2, s, s);
      }

      // Les trajets : zone de départ, trait qui lâche sa poudre, arrivée
      const T = ((now - t0) / 12000) % 1.25;
      for (const r of e.routes) {
        if (!e.visibles.has(r.slug)) continue;
        const a = VILLES[r.de];
        const b = VILLES[r.vers];
        if (!a || !b) continue;
        const A = vec(...a);
        const B = vec(...b);
        if (r.eteinte) {
          arc(A, B, 1, 0.03);
          x.setLineDash([3, 5]);
          x.strokeStyle = 'rgba(43,45,49,.75)';
          x.lineWidth = 1.2;
          x.stroke();
          x.setLineDash([]);
          continue;
        }
        const loc = (T - r.decalage) / 0.6;
        if (loc < 0) continue;
        const col = couleurFamille(r.famille);
        const vive = VIVES[r.famille ?? ''] ?? '150,150,150';

        const eclosion = Math.min(1, loc / 0.14);
        if (p(A)[2] > 0) {
          r.zone ??= zoneAutour(A, 7);
          x.fillStyle = `rgba(${vive},${0.95 * eclosion})`;
          for (const q of r.zone) {
            const [px, py, d] = p(q.v);
            if (d <= 0) continue;
            const s = (1.6 + 1.5 * d) * (1 + 0.25 * eclosion);
            x.fillRect(px - s / 2, py - s / 2, s, s);
          }
        }

        const av = Math.max(0, Math.min(1, (loc - 0.14) / 0.6));
        if (av > 0) {
          arc(A, B, av, 0.02);
          x.setLineDash(r.prochain ? [3, 5] : []);
          x.strokeStyle = `rgba(${col},.95)`;
          x.lineWidth = 2;
          x.stroke();
          x.setLineDash([]);
          if (av < 1) {
            for (const recul of [0, 0.02, 0.04, 0.06, 0.08]) {
              const u = av - recul;
              if (u <= 0) continue;
              const [ex, ey, d] = p(
                slerp(A, B, u),
                1 + 0.16 * Math.sin(Math.PI * u),
              );
              if (d > -0.05)
                P.emettre(ex, ey, col, r.prochain ? 1 : 2, 7, 0.25);
            }
            const [hx, hy, d] = p(
              slerp(A, B, av),
              1 + 0.16 * Math.sin(Math.PI * av),
            );
            if (d > -0.05) {
              x.beginPath();
              x.arc(hx, hy, 4, 0, 6.283);
              x.fillStyle = `rgb(${col})`;
              x.fill();
              x.strokeStyle = '#2B2D31';
              x.lineWidth = 1.5;
              x.stroke();
            }
          }
        }

        const arrivee = (loc - 0.74) / 0.26;
        if (arrivee > 0 && arrivee < 1) {
          const [bx, by, bd] = p(B);
          if (bd > 0) {
            const cle = `${r.de}${r.vers}${Math.floor((now - t0) / 12000)}`;
            if (!eclats.has(cle)) {
              eclats.add(cle);
              for (let k = 0; k < 40; k++) {
                const ang = Math.random() * 6.283;
                const rr = Math.random() * 18;
                P.emettre(
                  bx + Math.cos(ang) * rr,
                  by + Math.sin(ang) * rr * 0.6,
                  col,
                  1,
                  4,
                  0.15,
                );
              }
            }
            r.zoneB ??= zoneAutour(B, 4.5);
            x.fillStyle = `rgba(${vive},${0.85 * (1 - 0.5 * arrivee)})`;
            for (const q of r.zoneB) {
              const [px, py, d] = p(q.v);
              if (d <= 0) continue;
              const s = 1.6 + 1.5 * d;
              x.fillRect(px - s / 2, py - s / 2, s, s);
            }
          }
        }
      }

      // Reflet et bord du globe
      const sh = x.createRadialGradient(
        cx - R * 0.45,
        cy - R * 0.5,
        0,
        cx - R * 0.45,
        cy - R * 0.5,
        R * 0.7,
      );
      sh.addColorStop(0, 'rgba(43,45,49,.45)');
      sh.addColorStop(1, 'rgba(43,45,49,0)');
      x.fillStyle = sh;
      x.beginPath();
      x.arc(cx, cy, R, 0, 6.283);
      x.fill();
      const bord = x.createRadialGradient(cx, cy, R * 0.82, cx, cy, R);
      bord.addColorStop(0, 'rgba(58,61,67,0)');
      bord.addColorStop(1, 'rgba(58,61,67,.18)');
      x.fillStyle = bord;
      x.beginPath();
      x.arc(cx, cy, R, 0, 6.283);
      x.fill();
      P.pas();

      // Les villes des trajets, avec leur étiquette
      for (const nom of e.villes) {
        const ll = VILLES[nom];
        if (!ll) continue;
        const [px, py, d] = p(vec(...ll));
        if (d <= 0) continue;
        x.globalAlpha =
          Math.min(1, 0.35 + d) * (e.villesVisibles.has(nom) ? 1 : 0.25);
        x.beginPath();
        x.arc(px, py, 3.6, 0, 6.283);
        x.fillStyle = '#ECEDEE';
        x.fill();
        x.strokeStyle = '#2B2D31';
        x.lineWidth = 1.4;
        x.stroke();
        x.font = '700 11.5px Figtree,sans-serif';
        const tw = x.measureText(nom).width;
        const dec = DECALAGE[nom];
        const lx = px + (dec ? (dec[0] < 0 ? -tw - 24 : dec[0]) : 9);
        const ly = py + (dec ? dec[1] : -22);
        x.fillStyle = 'rgba(43,45,49,.92)';
        x.strokeStyle = '#4A4D54';
        x.lineWidth = 1;
        x.beginPath();
        x.roundRect(lx, ly, tw + 14, 19, 9.5);
        x.fill();
        x.stroke();
        x.fillStyle = '#ECEDEE';
        x.fillText(nom, lx + 7, ly + 13.5);
        x.globalAlpha = 1;
      }
    }

    preparer();
    let raf = 0;
    if (reduit) for (let i = 0; i < 200; i++) image(t0 + i * 45);
    else {
      const boucle = (now: number) => {
        image(now);
        raf = requestAnimationFrame(boucle);
      };
      raf = requestAnimationFrame(boucle);
    }

    const obs = new ResizeObserver(preparer);
    obs.observe(c);
    const presser = (ev: PointerEvent) => {
      glisse = { x: ev.clientX, y: ev.clientY, lo: lonC, la: latC };
      boite.setPointerCapture(ev.pointerId);
    };
    const bouger = (ev: PointerEvent) => {
      if (!glisse) return;
      lonC = glisse.lo - (ev.clientX - glisse.x) * 0.35;
      latC = Math.max(
        -60,
        Math.min(70, glisse.la + (ev.clientY - glisse.y) * 0.3),
      );
      if (reduit) image(performance.now());
    };
    const lacher = () => {
      glisse = null;
    };
    boite.addEventListener('pointerdown', presser);
    boite.addEventListener('pointermove', bouger);
    addEventListener('pointerup', lacher);
    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
      boite.removeEventListener('pointerdown', presser);
      boite.removeEventListener('pointermove', bouger);
      removeEventListener('pointerup', lacher);
    };
  }, []);

  return (
    <div className="box globebox" id="globebox" ref={refBoite}>
      <canvas id="c-glob" ref={refGlobe} aria-label={t('globe_des_sillages')} />
      <canvas id="c-glob-p" ref={refPoudre} aria-hidden="true" />
      <div className="legend">
        {LEGENDE_FAMILLES.map((f) => (
          <span key={f}>
            <i
              className="dot"
              style={{ background: `rgb(${couleurFamille(f)})` }}
            />
            {td(libelleFamille(f))}
          </span>
        ))}
        <span>
          <i className="dot" style={{ background: `rgb(${ETEINT})` }} />
          {td('Éteint')}
        </span>
      </div>
      {children}
    </div>
  );
}
