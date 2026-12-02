import type { Maillon, Source } from './analyse';
import { lienSource } from './prix';

// Ce que le tiroir « Source » de la maquette finale affiche (#drawer) :
// type, date, fiabilité, lignes, extrait, documents et méthode. Rempli avec
// ce que le service Data donne ; null = « À venir » (ADR 0017).
export type FicheSource = {
  titre: string;
  type: string;
  maj: string | null;
  // Fiabilité estimée en %, absente du contrat Data v0.3.2
  fiabilite: number | null;
  verifiee: boolean | null;
  lignes: [string, string][];
  extrait: string | null;
  documents: { titre: string; editeur: string; url: string }[];
  methode: string | null;
};

// Une source citée par un agent
export function ficheDeSource(s: Source): FicheSource {
  return {
    titre: s.titre,
    type: s.editeur,
    maj: s.date || null,
    fiabilite: null,
    verifiee: s.verifiee,
    lignes: [],
    extrait: s.titre,
    documents: s.url
      ? [{ titre: s.titre, editeur: s.editeur, url: s.url }]
      : [],
    methode: null,
  };
}

// La source du prix d'une matière (« FRED WPU01190106 »)
export function ficheDePrix(
  p: Maillon,
  libelles: {
    evolution: string;
    origine: string;
    periode: string;
    type: string;
  },
): FicheSource {
  const url = lienSource(p.source);
  const lignes: [string, string][] = [];
  if (p.detail) lignes.push([libelles.evolution, p.detail]);
  if (p.origine) lignes.push([libelles.origine, p.origine]);
  if (p.periode) lignes.push([libelles.periode, p.periode]);
  return {
    titre: `${p.nom} · ${p.source}`,
    type: libelles.type,
    maj: p.periode?.split('→').at(-1)?.trim() ?? null,
    fiabilite: null,
    verifiee: null,
    lignes,
    extrait: null,
    documents: url ? [{ titre: p.source, editeur: 'FRED', url }] : [],
    methode: null,
  };
}
