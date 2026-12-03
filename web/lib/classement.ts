import type { TendanceResume } from './api';
import {
  prevision,
  prixPrincipal,
  recherches,
  type TendanceMaquette,
} from './maquette';

// Colonnes triables du tableau des tendances (US-41) ; recherches et prévision
// se trient sur 6 mois (contrat maquette v0.4.0)
export type ColonneTri =
  | 'rang'
  | 'nom'
  | 'priorite'
  | 'pays'
  | 'duree'
  | 'recherches'
  | 'pics'
  | 'prevision'
  | 'prix';
export type Tri = { cle: ColonneTri; sens: 1 | -1 };

// Comme la maquette : par priorité, la plus haute d'abord
export const TRI_PAR_DEFAUT: Tri = { cle: 'priorite', sens: -1 };

// Priorité d'une tendance. La maquette la veut « score × fiabilité des
// sources » ; le catalogue Data ne donne pas encore la fiabilité par tendance,
// la priorité est donc le score M2 seul (ADR 0017 : rien d'inventé).
export function priorite(t: TendanceResume): number | null {
  return t.disponible ? t.score : null;
}

// Classement : les tendances analysables d'abord, par priorité, puis par nom
export function classer(liste: TendanceResume[]): Map<string, number> {
  const tries = [...liste].sort(
    (a, b) =>
      Number(b.disponible) - Number(a.disponible) ||
      (priorite(b) ?? -1) - (priorite(a) ?? -1) ||
      a.nom.localeCompare(b.nom, 'fr'),
  );
  return new Map(tries.map((t, i) => [t.slug, i + 1]));
}

// Tri d'une colonne : une valeur inconnue va toujours en bas
export function trier(
  liste: TendanceResume[],
  rangs: Map<string, number>,
  tri: Tri,
  maquette: Map<string, TendanceMaquette> = new Map(),
): TendanceResume[] {
  const val = (t: TendanceResume): number | string | null => {
    const m = maquette.get(t.slug);
    switch (tri.cle) {
      case 'recherches':
        return m ? recherches(m)[2] : null;
      case 'pics':
        return m ? m.m1.alertes : null;
      case 'prevision':
        return m ? prevision(m)[2] : null;
      case 'prix':
        return m ? (prixPrincipal(m)?.variationPct ?? null) : null;
      case 'rang':
        return rangs.get(t.slug) ?? null;
      case 'nom':
        return t.nom;
      case 'priorite':
        return priorite(t);
      case 'pays':
        return t.nbPays;
      case 'duree':
        return t.dureeMois;
    }
  };
  // À égalité, le rang départage
  const rang = (a: TendanceResume, b: TendanceResume) =>
    (rangs.get(a.slug) ?? 0) - (rangs.get(b.slug) ?? 0);
  return [...liste].sort((a, b) => {
    const x = val(a);
    const y = val(b);
    if (x === null || y === null)
      return x === y ? rang(a, b) : x === null ? 1 : -1;
    const c =
      typeof x === 'string'
        ? x.localeCompare(String(y), 'fr')
        : x - (y as number);
    return c * tri.sens || rang(a, b);
  });
}

// Un clic sur une colonne trie (les chiffres du plus grand au plus petit),
// un second clic inverse l'ordre (US-41)
export function basculer(tri: Tri, cle: ColonneTri): Tri {
  if (tri.cle === cle) return { cle, sens: tri.sens === 1 ? -1 : 1 };
  return { cle, sens: cle === 'rang' || cle === 'nom' ? 1 : -1 };
}
