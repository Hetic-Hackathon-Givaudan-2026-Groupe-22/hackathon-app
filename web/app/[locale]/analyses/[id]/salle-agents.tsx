'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { mouvementReduit } from '@/lib/canvas-anime';
import { ajusterCanvas } from '@/lib/poudre';
import { creerSalle, type Salle, type TextesSalle } from '@/lib/salle-agents';

// La salle des agents du design (canvas c-room) ; « etape » vient de l'API :
// l'agent au travail, ou le nombre d'agents quand tous ont fini
export function SalleAgents({
  etape,
  rejeu,
  textes,
}: {
  etape: number;
  // Change de valeur pour rejouer la scène depuis le début
  rejeu: number;
  textes: TextesSalle;
}) {
  const t = useTranslations();
  const ref = useRef<HTMLCanvasElement>(null);
  const salle = useRef<Salle | null>(null);
  const textesRef = useRef(textes);
  const etapeRef = useRef(etape);

  useEffect(() => {
    const c = ref.current;
    const x = c?.getContext('2d');
    if (!c || !x) return;
    const s = creerSalle(x, textesRef.current, mouvementReduit());
    salle.current = s;
    const preparer = () => {
      const taille = ajusterCanvas(c);
      if (taille) s.taille(taille.w, taille.h);
    };
    preparer();
    s.etape(etapeRef.current);
    let raf = 0;
    const boucle = (now: number) => {
      s.image(now);
      raf = requestAnimationFrame(boucle);
    };
    raf = requestAnimationFrame(boucle);
    const obs = new ResizeObserver(preparer);
    obs.observe(c);
    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
      salle.current = null;
    };
  }, []);

  useEffect(() => {
    etapeRef.current = etape;
    salle.current?.etape(etape);
  }, [etape]);

  useEffect(() => {
    if (rejeu) salle.current?.rejouer();
  }, [rejeu]);

  return (
    <div className="box roombox">
      <canvas id="c-room" ref={ref} aria-label={t('salle_des_agents_aria')} />
    </div>
  );
}
