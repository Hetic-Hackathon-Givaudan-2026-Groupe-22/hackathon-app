'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTd } from '@/lib/traduction';
import type { TendanceResume } from '@/lib/api';
import { mouvementReduit } from '@/lib/canvas-anime';
import { trajet, villeDe } from '@/lib/catalogue';
import { couleurFamille } from '@/lib/famille';
import { CLE_DECISION, CLE_STADE, pct } from '@/lib/maquette';
import { useMaquette } from '@/lib/use-maquette';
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
import { teinte } from '@/lib/teinte';

const D = Math.PI / 180;

// Couleurs vives des familles : la zone de départ et d'arrivée s'allume
const VIVES: Record<string, string> = {
  gourmand: '240,160,20',
  fruite: '236,86,128',
  vert: '30,178,124',
  floral: '96,116,242',
};

type Etat = {
  routes: (Route & { zone?: PointTerre[]; zoneB?: PointTerre[] })[];
  visibles: Set<string>;
  villes: Set<string>;
  // Rôle de chaque ville pour la tendance mise en avant : départ, présente, prévue
  roles: Map<string, 'o' | 'd' | 'n'>;
  // Couleur de la tendance mise en avant
  fc: string;
  // Tendance mise en avant : son trajet se rejoue quand elle change
  hl: string | null;
  cible: [number, number] | null;
};

// Ce que la bulle d'une ville affiche (#gPop de la maquette)
type Bulle = { ville: string; slug: string; x: number; y: number } | null;

// Globe des sillages du design (canvas c-glob) : chaque tendance part de son
// premier marché et laisse une traînée de poudre à la couleur de sa famille
// vers les marchés qu'elle touche. Le globe tourne seul, et à la souris.
export function GlobeSillages({
  toutes,
  visibles,
  cible,
  onAnalyser,
  children,
}: {
  toutes: TendanceResume[];
  visibles: TendanceResume[];
  cible: [number, number] | null;
  // « Voir l'analyse » depuis la bulle d'une ville
  onAnalyser?: (x: TendanceResume) => void;
  // Légende de la tendance survolée (US-41), dans la boîte du globe
  children?: React.ReactNode;
}) {
  const t = useTranslations();
  const td = useTd();
  const locale = useLocale();
  const maquette = useMaquette();
  const refGlobe = useRef<HTMLCanvasElement>(null);
  const refPoudre = useRef<HTMLCanvasElement>(null);
  const refBoite = useRef<HTMLDivElement>(null);

  // Ce que la boucle dessine, mis à jour sans la relancer
  const etat = useRef<Etat>({
    routes: [],
    visibles: new Set(),
    villes: new Set(),
    roles: new Map(),
    fc: '200,200,200',
    hl: null,
    cible: null,
  });
  const [bulle, setBulle] = useState<Bulle>(null);
  // Libellés lus par la boucle de dessin
  const textes = useRef({ depart: '', prevu: '' });
  useEffect(() => {
    textes.current = {
      depart: t('gl_depart_court'),
      prevu: t('gl_prevu_court'),
    };
  });
  const focus = visibles.length === 1 ? visibles[0] : null;
  const roles = useMemo(() => {
    const m = new Map<string, 'o' | 'd' | 'n'>();
    if (focus) {
      const { depart, arrivees } = trajet(focus);
      focus.prochains.map(villeDe).forEach((v) => v && m.set(v, 'n'));
      arrivees.forEach((v) => m.set(v, 'd'));
      if (depart) m.set(depart, 'o');
    }
    return m;
  }, [focus]);
  const fc = focus
    ? focus.statut === 'eteint'
      ? '81,85,93'
      : couleurFamille(focus.famille)
    : '200,200,200';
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
      roles,
      fc,
      hl: focus?.slug ?? null,
      cible,
    };
  }, [routes, toutes, visibles, cible, focus, roles, fc]);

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
    // Le trajet de la tendance mise en avant se joue une fois, à chaque changement
    let hlT = t0;
    let hlK: string | null = null;
    // Villes visibles, pour le clic (window._gc de la maquette)
    let gc: [string, number, number][] = [];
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
      at.addColorStop(0, teinte('rgba(172,176,183,.45)'));
      at.addColorStop(1, teinte('rgba(43,45,49,0)'));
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
      g.addColorStop(0, teinte('#575C65'));
      g.addColorStop(0.55, teinte('#3A3D42'));
      g.addColorStop(1, teinte('#2B2D31'));
      x.fillStyle = g;
      x.beginPath();
      x.arc(cx, cy, R, 0, 6.283);
      x.fill();
      x.strokeStyle = teinte('rgba(180,183,190,.10)');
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
      if (e.hl !== hlK) {
        hlK = e.hl;
        hlT = now;
      }
      const T = reduit ? 1.25 : Math.min(1.25, (now - hlT) / 4200);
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
          x.strokeStyle = teinte('rgba(43,45,49,.75)');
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
          r.zone ??= zoneAutour(A, 4.5);
          x.fillStyle = `rgba(${vive},${0.55 * eclosion})`;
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
          x.lineWidth = 2.2;
          x.stroke();
          x.setLineDash([]);
          if (av < 1) {
            for (const recul of [0, 0.05]) {
              const u = av - recul;
              if (u <= 0) continue;
              const [ex, ey, d] = p(
                slerp(A, B, u),
                1 + 0.16 * Math.sin(Math.PI * u),
              );
              if (d > -0.05) P.emettre(ex, ey, col, 1, 4, 0.18);
            }
            const [hx, hy, d] = p(
              slerp(A, B, av),
              1 + 0.16 * Math.sin(Math.PI * av),
            );
            if (d > -0.05) {
              x.beginPath();
              x.arc(hx, hy, 3, 0, 6.283);
              x.fillStyle = `rgb(${col})`;
              x.fill();
              x.strokeStyle = teinte('#2B2D31');
              x.lineWidth = 1.5;
              x.stroke();
            }
          }
        }

        const arrivee = (loc - 0.74) / 0.26;
        if (arrivee > 0 && arrivee < 1) {
          const [bx, by, bd] = p(B);
          if (bd > 0) {
            const cle = `${r.de}${r.vers}${hlT}`;
            if (!eclats.has(cle)) {
              eclats.add(cle);
              for (let k = 0; k < 12; k++) {
                const ang = Math.random() * 6.283;
                const rr = Math.random() * 12;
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
            x.fillStyle = `rgba(${vive},${0.5 * (1 - 0.5 * arrivee)})`;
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
      sh.addColorStop(0, teinte('rgba(43,45,49,.45)'));
      sh.addColorStop(1, teinte('rgba(43,45,49,0)'));
      x.fillStyle = sh;
      x.beginPath();
      x.arc(cx, cy, R, 0, 6.283);
      x.fill();
      const bord = x.createRadialGradient(cx, cy, R * 0.82, cx, cy, R);
      bord.addColorStop(0, teinte('rgba(58,61,67,0)'));
      bord.addColorStop(1, teinte('rgba(58,61,67,.18)'));
      x.fillStyle = bord;
      x.beginPath();
      x.arc(cx, cy, R, 0, 6.283);
      x.fill();
      P.pas();

      // Toutes les villes : départ (or), présente (couleur de la famille),
      // prévue (pointillés), les autres en petit point gris
      gc = [];
      for (const nom of Object.keys(VILLES)) {
        const [px, py, d] = p(vec(...VILLES[nom]));
        if (d <= 0) continue;
        gc.push([nom, px, py]);
        const role = e.roles.get(nom) ?? null;
        x.globalAlpha = Math.min(1, 0.35 + d);
        if (!role) {
          x.globalAlpha *= 0.35;
          x.beginPath();
          x.arc(px, py, 2.2, 0, 6.283);
          x.fillStyle = teinte('#9599A2');
          x.fill();
          x.globalAlpha = 1;
          continue;
        }
        if (role === 'o') {
          x.beginPath();
          x.arc(px, py, 7, 0, 6.283);
          x.fillStyle = '#FFC93C';
          x.fill();
          x.strokeStyle = teinte('#2B2D31');
          x.lineWidth = 2;
          x.stroke();
        } else if (role === 'd') {
          x.beginPath();
          x.arc(px, py, 5.2, 0, 6.283);
          x.fillStyle = `rgb(${e.fc})`;
          x.fill();
          x.strokeStyle = teinte('#2B2D31');
          x.lineWidth = 1.5;
          x.stroke();
        } else {
          x.setLineDash([2.5, 2.5]);
          x.beginPath();
          x.arc(px, py, 5.5, 0, 6.283);
          x.strokeStyle = `rgb(${e.fc})`;
          x.lineWidth = 1.8;
          x.stroke();
          x.setLineDash([]);
        }
        const lab =
          role === 'o'
            ? `${nom} · ${textes.current.depart}`
            : role === 'n'
              ? `${nom} · ${textes.current.prevu}`
              : nom;
        x.font = '700 11.5px Figtree,sans-serif';
        const tw = x.measureText(lab).width;
        const off = (
          {
            Londres: [-tw - 26, -24],
            Paris: [-tw - 24, 2],
            Berlin: [10, -4],
          } as Record<string, [number, number]>
        )[nom] ?? [9, -22];
        const lx = px + off[0];
        const ly = py + off[1];
        x.fillStyle = teinte('rgba(43,45,49,.94)');
        x.strokeStyle =
          role === 'o'
            ? '#FFC93C'
            : role === 'n'
              ? teinte('#6A6E77')
              : teinte('#C2C5CA');
        x.lineWidth = 1;
        x.beginPath();
        if (x.roundRect) x.roundRect(lx, ly, tw + 14, 19, 9.5);
        else x.rect(lx, ly, tw + 14, 19);
        x.fill();
        x.stroke();
        x.fillStyle = role === 'n' ? teinte('#A8ACB3') : teinte('#E6E7E9');
        x.fillText(lab, lx + 7, ly + 13.5);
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
    let d0: [number, number] | null = null;
    const villeA = (ev: MouseEvent) => {
      const r = c.getBoundingClientRect();
      const px = ev.clientX - r.left;
      const py = ev.clientY - r.top;
      let best: string | null = null;
      let bd = 28 * 28;
      for (const [n, gx, gy] of gc) {
        const dd = (px - gx) ** 2 + (py - gy) ** 2;
        if (dd < bd) {
          bd = dd;
          best = n;
        }
      }
      return best;
    };
    const clic = (ev: MouseEvent) => {
      if ((ev.target as Element).closest('#gPop')) return;
      if (d0 && Math.hypot(ev.clientX - d0[0], ev.clientY - d0[1]) > 5) return;
      const n = villeA(ev);
      const r = boite.getBoundingClientRect();
      setBulle(
        n && etat.current.hl
          ? {
              ville: n,
              slug: etat.current.hl,
              x: Math.min(r.width - 230, Math.max(8, ev.clientX - r.left + 12)),
              y: Math.min(
                r.height - 150,
                Math.max(70, ev.clientY - r.top - 20),
              ),
            }
          : null,
      );
    };
    const curseur = (ev: MouseEvent) => {
      if (!glisse) boite.style.cursor = villeA(ev) ? 'pointer' : 'grab';
    };
    const presser = (ev: PointerEvent) => {
      d0 = [ev.clientX, ev.clientY];
      if ((ev.target as Element).closest('button')) return;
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
    boite.addEventListener('click', clic);
    boite.addEventListener('mousemove', curseur);
    addEventListener('pointerup', lacher);
    // Un clic hors du globe ferme la bulle
    const dehors = (ev: MouseEvent) => {
      if (!(ev.target as Element).closest('#globebox')) setBulle(null);
    };
    document.addEventListener('click', dehors);
    return () => {
      document.removeEventListener('click', dehors);
      cancelAnimationFrame(raf);
      obs.disconnect();
      boite.removeEventListener('click', clic);
      boite.removeEventListener('mousemove', curseur);
      boite.removeEventListener('pointerdown', presser);
      boite.removeEventListener('pointermove', bouger);
      removeEventListener('pointerup', lacher);
    };
  }, []);

  return (
    <div className="box globebox" id="globebox" ref={refBoite}>
      <canvas id="c-glob" ref={refGlobe} aria-label={t('globe_des_sillages')} />
      <canvas id="c-glob-p" ref={refPoudre} aria-hidden="true" />
      {children}
      {bulle && focus && bulle.slug === focus.slug && (
        <div className="gpop" id="gPop" style={{ left: bulle.x, top: bulle.y }}>
          {(() => {
            const role = roles.get(bulle.ville);
            const lieu = [
              focus.origine,
              ...focus.destinations,
              ...focus.prochains,
            ].find((l) => l && villeDe(l) === bulle.ville);
            // Chiffres du pays (Google Trends est mesuré par pays, pas par ville)
            const m = maquette.get(focus.slug);
            const rp = lieu
              ? m?.recherches.parPays.find((p) => p.pays === lieu.pays)
              : undefined;
            const pv = lieu
              ? m?.previsionM3.parPays.find((p) => p.pays === lieu.pays)
              : undefined;
            return (
              <>
                <b>
                  {lieu ? td(lieu.nomPays) : bulle.ville}
                  {lieu?.ville && <span>{lieu.ville}</span>}
                </b>
                <p>
                  {role === 'o'
                    ? t('gl_point_depart')
                    : role === 'd'
                      ? t('gl_deja_presente')
                      : role === 'n'
                        ? t('gl_prochain_prevu')
                        : t('gl_pas_suivie', { nom: focus.nom })}
                </p>
                {(role === 'o' || role === 'd') && (
                  <div className="gpk">
                    <span>
                      <b>
                        {rp ? pct(rp.variation6mPct, locale) : td('À venir')}
                      </b>
                      {t('ag_recherches_6')}
                      {rp?.stade && ` · ${t(CLE_STADE[rp.stade])}`}
                    </span>
                    <span>
                      <b>
                        {pv?.decision
                          ? t(CLE_DECISION[pv.decision])
                          : rp
                            ? '—'
                            : td('À venir')}
                      </b>
                      {t('ag_prevision_6')}
                    </span>
                  </div>
                )}
                {focus.statut !== 'eteint' && onAnalyser && (
                  <button
                    type="button"
                    className="lnk"
                    onClick={() => onAnalyser(focus)}
                  >
                    {t('gl_voir_analyse')} ›
                  </button>
                )}
              </>
            );
          })()}
        </div>
      )}
      <div
        className="glg"
        id="gLeg"
        style={{ '--fc': `rgb(${fc})` } as React.CSSProperties}
      >
        <span>
          <i className="lg o" />
          {t('gl_depart')}
        </span>
        <span>
          <i className="lg d" />
          {t('gl_deja_presente_court')}
        </span>
        <span>
          <i className="lg n" />
          {t('gl_prochain_prevu_court')}
        </span>
        <span className="gtip">{t('gl_cliquez_ville')}</span>
      </div>
    </div>
  );
}
