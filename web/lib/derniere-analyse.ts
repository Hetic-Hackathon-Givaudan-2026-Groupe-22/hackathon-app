'use client';

import { useSyncExternalStore } from 'react';

// La dernière analyse ouverte, gardée dans le navigateur : les étapes 2 à 5
// y mènent depuis Tendances, et la liste des tendances propose d'y revenir (US-46)
export type DerniereAnalyse = {
  id: string;
  slug: string;
  nom: string;
  // L'écran quitté (Analyse, Traduction, Verdict ou Plan), pour y revenir
  chemin?: string;
};

const CLE = 'sillage.derniereAnalyse';
const abonnes = new Set<() => void>();
let cache: { brut: string | null; valeur: DerniereAnalyse | null } = {
  brut: null,
  valeur: null,
};

export function lireDerniere(brut: string | null): DerniereAnalyse | null {
  if (!brut) return null;
  try {
    const v = JSON.parse(brut) as Partial<DerniereAnalyse>;
    return v.id && v.slug && v.nom
      ? {
          id: String(v.id),
          slug: v.slug,
          nom: v.nom,
          ...(typeof v.chemin === 'string' && v.chemin.startsWith('/analyses/')
            ? { chemin: v.chemin }
            : {}),
        }
      : null;
  } catch {
    return null;
  }
}

function instantane(): DerniereAnalyse | null {
  const brut = localStorage.getItem(CLE);
  if (brut !== cache.brut) cache = { brut, valeur: lireDerniere(brut) };
  return cache.valeur;
}

export function garderDerniere(a: DerniereAnalyse) {
  localStorage.setItem(CLE, JSON.stringify(a));
  abonnes.forEach((f) => f());
}

export function useDerniereAnalyse(): DerniereAnalyse | null {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      window.addEventListener('storage', f);
      return () => {
        abonnes.delete(f);
        window.removeEventListener('storage', f);
      };
    },
    instantane,
    () => null,
  );
}
