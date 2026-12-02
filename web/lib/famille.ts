import type { Famille, StatutTendance } from './api';

// Couleur pastel de chaque famille d'arômes (palette du design, ADR 0011),
// familles du contrat Data v0.3.0 (ADR 0017)
const FAMILLES: Record<Famille, { rvb: string; libelle: string }> = {
  gourmand: { rvb: '246,195,94', libelle: 'Gourmand' },
  fruite: { rvb: '244,166,183', libelle: 'Fruité' },
  vert: { rvb: '142,214,184', libelle: 'Vert et frais' },
  floral: { rvb: '169,184,245', libelle: 'Floral' },
};

export const ETEINT = '201,204,214';

// Une famille absente (pas encore reçue de la Data) est grise, « À venir »
export function couleurFamille(famille: string | null): string {
  return (famille && FAMILLES[famille as Famille]?.rvb) || ETEINT;
}

export function libelleFamille(famille: string | null): string {
  return (famille && FAMILLES[famille as Famille]?.libelle) || 'À venir';
}

// Pastille de statut d'une tendance, comme dans le design (US-09)
const STATUTS: Record<StatutTendance, { libelle: string; chip: string }> = {
  a_trancher: { libelle: 'À trancher', chip: 'risk' },
  signal_fort: { libelle: 'Signal fort', chip: 'go' },
  signal_faible: { libelle: 'Signal faible', chip: 'wait' },
  eteint: { libelle: 'Éteint', chip: 'off' },
};

export function statutTendance(statut: string | null) {
  if (!statut) return { libelle: 'À venir', chip: 'off' };
  return STATUTS[statut as StatutTendance] ?? { libelle: statut, chip: 'off' };
}

// Légende (US-12) : une entrée par couleur, toujours accompagnée de son nom
export const LEGENDE_FAMILLES = Object.keys(FAMILLES) as Famille[];

export const LEGENDE_STATUTS = (Object.keys(STATUTS) as StatutTendance[]).map(
  statutTendance,
);
