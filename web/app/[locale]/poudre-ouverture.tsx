'use client';

import { useRef } from 'react';
import { useCanvasAnime, mouvementReduit } from '@/lib/canvas-anime';
import {
  FAMILLES_POUDRE,
  FAMILLES_RVB,
  Poudre,
  sourceOuverture,
} from '@/lib/poudre';

// Ouverture du design : une traînée de poudre parcourt l'écran ; le pointeur
// la repousse et disperse les grains (canvas c-intro de sillage.js)
export function PoudreOuverture() {
  const ref = useRef<HTMLCanvasElement>(null);

  useCanvasAnime(ref, () => {
    let P: Poudre | null = null;
    let acc = 0;
    // Pointeur (position, vitesse, dernier mouvement) et décalage de la source
    const M = { x: -999, y: -999, vx: 0, vy: 0, t: 0 };
    const O = { x: 0, y: 0, vx: 0, vy: 0 };

    const suivre = (e: PointerEvent) => {
      const c = ref.current;
      if (!c) return;
      const r = c.getBoundingClientRect();
      const nx = e.clientX - r.left;
      const ny = e.clientY - r.top;
      if (performance.now() - M.t < 100) {
        M.vx = M.vx * 0.5 + (nx - M.x) * 0.5;
        M.vy = M.vy * 0.5 + (ny - M.y) * 0.5;
      }
      M.x = nx;
      M.y = ny;
      M.t = performance.now();
    };
    addEventListener('pointermove', suivre);

    function image() {
      if (!P) return;
      acc += 0.0075;
      let [sx, sy] = sourceOuverture(acc, P.w, P.h);
      const actif = performance.now() - M.t < 180;
      const sp = Math.min(60, Math.hypot(M.vx, M.vy));

      // La source fuit le pointeur, puis revient à sa courbe
      const dx = sx + O.x - M.x;
      const dy = sy + O.y - M.y;
      const d = Math.hypot(dx, dy) || 1;
      if (actif && d < 200) {
        const f = 1 - d / 200;
        O.vx += (dx / d) * f * (1.4 + sp * 0.08) + M.vx * f * 0.12;
        O.vy += (dy / d) * f * (1.4 + sp * 0.08) + M.vy * f * 0.12;
      }
      O.vx += -O.x * 0.012;
      O.vy += -O.y * 0.012;
      O.vx *= 0.93;
      O.vy *= 0.93;
      O.x += O.vx;
      O.y += O.vy;
      sx += O.x;
      sy += O.y;

      // Les grains proches du pointeur sont poussés
      if (actif && sp > 0.5) {
        for (const p of P.grains) {
          const gx = p.x - M.x;
          const gy = p.y - M.y;
          const dd = gx * gx + gy * gy;
          if (dd < 120 * 120) {
            const g = Math.sqrt(dd) || 1;
            const f = 1 - g / 120;
            p.px = (p.px ?? 0) + (gx / g) * f * 0.9 + M.vx * f * 0.16;
            p.py = (p.py ?? 0) + (gy / g) * f * 0.9 + M.vy * f * 0.16;
          }
        }
      }
      for (const p of P.grains)
        if (p.px || p.py) {
          p.x += p.px ?? 0;
          p.y += p.py ?? 0;
          p.px = (p.px ?? 0) * 0.9;
          p.py = (p.py ?? 0) * 0.9;
          if (Math.abs(p.px) + Math.abs(p.py) < 0.02) p.px = p.py = 0;
        }
      M.vx *= 0.85;
      M.vy *= 0.85;

      for (let i = 0; i < 9; i++) {
        const f = FAMILLES_POUDRE[Math.floor(Math.random() * 4)];
        P.emettre(sx, sy, FAMILLES_RVB[f], 1, 30);
      }
      P.pas();
    }

    return {
      preparer(x, w, h) {
        P = new Poudre(x, w, h, {
          clear: true,
          max: 3000,
          rmax: 2.2,
          rmin: 0.6,
          decay: 0.988,
        });
        // Sans animation : une trace figée, dessinée une fois
        if (mouvementReduit()) for (let i = 0; i < 160; i++) image();
      },
      image,
      fin: () => removeEventListener('pointermove', suivre),
    };
  });

  return <canvas id="c-intro" ref={ref} aria-hidden="true" />;
}
