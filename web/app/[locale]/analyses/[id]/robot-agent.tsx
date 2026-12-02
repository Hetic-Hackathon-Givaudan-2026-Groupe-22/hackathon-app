'use client';

import { useEffect, useRef } from 'react';
import { dessinerScene, dessinerSolo, formeDe } from '@/lib/personnage';

// Le personnage d'un agent, dessiné sur canvas comme dans la maquette finale :
// dans sa carte il danse au survol (cardBots), dans le panneau il danse
// entouré de grains (soloLoop)
export function RobotAgent({
  nom,
  teinte,
  solo = false,
}: {
  nom: string;
  teinte: string;
  solo?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const q = cv?.getContext('2d');
    if (!cv || !q) return;
    const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { forme } = formeDe(nom);
    let w = 0;
    let h = 0;
    // fit() de la maquette : le canvas à la taille affichée, net en haute densité
    const ajuster = () => {
      const r = cv.getBoundingClientRect();
      if (!r.width) return false;
      const d = Math.min(devicePixelRatio || 1, 2);
      cv.width = r.width * d;
      cv.height = r.height * d;
      q.setTransform(d, 0, 0, d, 0, 0);
      w = r.width;
      h = r.height;
      return true;
    };
    let raf = 0;
    const image = (now: number) => {
      raf = requestAnimationFrame(image);
      if (Math.abs(w - cv.clientWidth) > 1 && !ajuster()) return;
      if (solo) {
        dessinerScene(q, w, h, forme, teinte, reduit ? 0 : now);
        return;
      }
      q.clearRect(0, 0, w, h);
      const survol = !!cv.closest('.agcard')?.matches(':hover');
      dessinerSolo(
        q,
        forme,
        teinte,
        reduit ? 0 : now,
        w / 2,
        h * 0.9,
        Math.min(w, h) / 40,
        survol && !reduit,
        'none',
      );
    };
    ajuster();
    raf = requestAnimationFrame(image);
    return () => cancelAnimationFrame(raf);
  }, [nom, teinte, solo]);

  return (
    <canvas
      ref={ref}
      id={solo ? 'c-solo' : undefined}
      className={solo ? undefined : 'agbot'}
      aria-hidden="true"
    />
  );
}
