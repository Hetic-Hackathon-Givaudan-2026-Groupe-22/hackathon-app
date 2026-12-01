'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { ajusterCanvas } from './poudre';

export type Scene = {
  // Appelée au montage et à chaque redimensionnement, avec la taille affichée
  preparer: (x: CanvasRenderingContext2D, w: number, h: number) => void;
  // Une image ; absente ou ignorée quand l'utilisateur réduit les animations
  image?: (t: number) => void;
  // Au démontage : retirer les écouteurs posés par la scène
  fin?: () => void;
};

export function mouvementReduit(): boolean {
  return (
    typeof matchMedia === 'function' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

// Boucle d'animation d'un canvas du design : taille en pixels physiques,
// redimensionnement, arrêt au démontage et respect de prefers-reduced-motion
export function useCanvasAnime(
  ref: RefObject<HTMLCanvasElement | null>,
  creer: () => Scene,
): void {
  // La dernière fonction reçue, sans relancer la boucle à chaque rendu
  const creerRef = useRef(creer);
  useEffect(() => {
    creerRef.current = creer;
  });

  useEffect(() => {
    const c = ref.current;
    const x = c?.getContext('2d');
    if (!c || !x) return;
    const scene = creerRef.current();
    const reduit = mouvementReduit();
    let raf = 0;

    const preparer = () => {
      const taille = ajusterCanvas(c);
      if (taille) scene.preparer(x, taille.w, taille.h);
    };
    preparer();

    const boucle = (t: number) => {
      scene.image?.(t);
      raf = requestAnimationFrame(boucle);
    };
    if (!reduit && scene.image) raf = requestAnimationFrame(boucle);

    const obs = new ResizeObserver(preparer);
    obs.observe(c);
    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
      scene.fin?.();
    };
  }, [ref]);
}
