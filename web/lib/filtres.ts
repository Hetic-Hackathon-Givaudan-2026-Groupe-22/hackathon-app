import type { Lieu, TendanceResume } from './api';
import { SEUIL_DURABLE, SEUIL_SURVEILLER } from './regle';

// Filtres de la vue Sillages, comme dans le design (US-11) : ils se cumulent.
// '' = pas de filtre.
export type Filtres = {
  depart: string;
  arrivee: string;
  famille: string;
  statut: string;
  duree: '' | 'courte' | 'longue';
  note: string;
  matiere: string;
  // Code ISO2 d'un pays touché : départ, présence ou prochain marché (US-59)
  pays: string;
  // Année du premier signal (US-59)
  debut: string;
  // Intensité du signal, d'après le score buzz ou durable (US-81)
  intensite: '' | Intensite;
  // Pays d'où vient la tendance : son premier marché (US-81)
  origine: string;
};

export type Intensite = 'fort' | 'moyen' | 'faible';

// Intensité du signal : les seuils de la règle de décision (70 et 55 sur 100) ;
// null quand la Data n'a pas encore de score
export function intensite(t: TendanceResume): Intensite | null {
  if (t.score === null) return null;
  return t.score >= SEUIL_DURABLE
    ? 'fort'
    : t.score >= SEUIL_SURVEILLER
      ? 'moyen'
      : 'faible';
}

export type CleFiltre = keyof Filtres;

export const SANS_FILTRE: Filtres = {
  depart: '',
  arrivee: '',
  famille: '',
  statut: '',
  duree: '',
  note: '',
  matiere: '',
  pays: '',
  debut: '',
  intensite: '',
  origine: '',
};

// Les 5 marchés suivis par la Data, regroupés par région
export const REGION: Record<Lieu['pays'], string> = {
  AE: 'Moyen-Orient',
  FR: 'Europe',
  JP: 'Asie',
  KR: 'Asie',
  US: 'Amériques',
};

// Point du globe vers lequel tourner quand une région est choisie [lat, lon]
export const CENTRE_REGION: Record<string, [number, number]> = {
  Europe: [50, 10],
  Asie: [35, 130],
  Amériques: [38, -95],
  'Moyen-Orient': [24, 54],
};

export const REGIONS = Object.keys(CENTRE_REGION);

// Sous 6 mois depuis le premier signal : une tendance jeune
export const SEUIL_DUREE_MOIS = 6;

export function correspond(t: TendanceResume, f: Filtres): boolean {
  if (f.depart && (!t.origine || REGION[t.origine.pays] !== f.depart))
    return false;
  if (
    f.arrivee &&
    ![...t.destinations, ...t.prochains].some(
      (l) => REGION[l.pays] === f.arrivee,
    )
  )
    return false;
  if (f.famille && t.famille !== f.famille) return false;
  if (f.intensite && intensite(t) !== f.intensite) return false;
  if (f.origine && t.origine?.pays !== f.origine) return false;
  if (f.statut && t.statut !== f.statut) return false;
  if (f.duree) {
    if (t.dureeMois === null) return false;
    const courte = t.dureeMois < SEUIL_DUREE_MOIS;
    if (courte !== (f.duree === 'courte')) return false;
  }
  if (f.note && !t.notes?.includes(f.note)) return false;
  if (f.pays && !paysDe(t).includes(f.pays)) return false;
  if (f.debut && anneeDebut(t) !== f.debut) return false;
  if (f.matiere && !t.matieres?.includes(f.matiere)) return false;
  return true;
}

// Les pays où la tendance part, est présente ou est attendue
export function paysDe(t: TendanceResume): string[] {
  return [
    ...new Set(
      [t.origine, ...t.destinations, ...t.prochains]
        .filter((l): l is Lieu => l !== null)
        .map((l) => l.pays),
    ),
  ];
}

// Année du premier signal : la date des données moins la durée, null si inconnue
export function anneeDebut(t: TendanceResume): string | null {
  if (!t.miseAJour || t.dureeMois === null) return null;
  const d = new Date(`${t.miseAJour}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - t.dureeMois);
  return String(d.getUTCFullYear());
}

export function filtrer(liste: TendanceResume[], f: Filtres) {
  return liste.filter((t) => correspond(t, f));
}

export function nombreFiltresActifs(f: Filtres): number {
  return Object.values(f).filter((v) => v !== '').length;
}

// Nombre de tendances si l'on choisit cette valeur, les autres filtres gardés
export function compter(
  liste: TendanceResume[],
  f: Filtres,
  cle: CleFiltre,
  valeur: string,
): number {
  return filtrer(liste, { ...f, [cle]: valeur } as Filtres).length;
}

// Valeurs proposées pour un filtre, tirées des tendances, triées ; une valeur
// pas encore reçue de la Data (null) n'est pas proposée
export function valeursDe(
  liste: TendanceResume[],
  cle: 'famille' | 'statut' | 'note' | 'matiere' | 'pays' | 'debut' | 'origine',
): string[] {
  if (cle === 'debut') {
    const annees = liste.map(anneeDebut).filter((a): a is string => !!a);
    return [...new Set(annees)].sort().reverse();
  }
  const vals = liste.flatMap((t) => {
    if (cle === 'pays') return paysDe(t);
    if (cle === 'origine') return t.origine ? [t.origine.pays] : [];
    if (cle === 'note') return t.notes ?? [];
    if (cle === 'matiere') return t.matieres ?? [];
    return t[cle] === null ? [] : [t[cle]];
  });
  return [...new Set(vals)].sort((a, b) => a.localeCompare(b, 'fr'));
}

// Région vers laquelle tourner le globe : celle du départ, sinon de l'arrivée
export function regionVisee(f: Filtres): [number, number] | null {
  const origine = REGION[f.origine as Lieu['pays']];
  return (
    CENTRE_REGION[f.depart] ??
    (origine ? CENTRE_REGION[origine] : undefined) ??
    CENTRE_REGION[f.arrivee] ??
    null
  );
}
