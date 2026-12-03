import type { Analyse } from './analyse';
import type { TendanceMaquette } from './maquette';

// Une ligne du tableau « Prix au kilo, matière par matière » (US-62)
export type LignePrix = {
  matiere: string;
  origine: string | null;
  // Prix il y a un an et aujourd'hui ; null = à venir (ADR 0017)
  debut: number | null;
  fin: number | null;
  unite: string | null;
  variation: number | null;
  risque: 'eleve' | 'moyen' | 'faible' | null;
  // Mois du premier et du dernier relevé (US-54)
  du: string | null;
  au: string | null;
  source: string | null;
  // Ce que le service Data dit du relevé (« 214,3 → 240,4 … »)
  detail: string | null;
  reference: boolean;
  substitut: boolean;
};

// Niveau de risque du prix sur un an, seuils du contrat maquette v0.4.0 :
// élevé à partir de +10 %, moyen à partir de +3 %, sinon faible (une baisse
// n'est pas un risque d'achat)
export function risquePrix(variation: number | null): LignePrix['risque'] {
  if (variation === null) return null;
  return variation >= 10 ? 'eleve' : variation >= 3 ? 'moyen' : 'faible';
}

// « 2025-09 → 2026-09 » -> ['2025-09', '2026-09']
function bornes(
  periode: string | null | undefined,
): [string | null, string | null] {
  const m = periode?.match(/(\d{4}-\d{2}).*?(\d{4}-\d{2})/);
  return m ? [m[1], m[2]] : [null, null];
}

// Les prix de l'analyse, le premier étant le prix de référence (pas une
// moyenne), puis les substituts, dont le prix reste à venir s'il n'est pas chiffré
export function lignesPrix(
  chaine: Analyse['chaine'],
  maquette?: TendanceMaquette,
): LignePrix[] {
  const substituts = (chaine?.substituts ?? []).map((s): LignePrix => ({
    matiere: s.substitut,
    origine: null,
    debut: null,
    fin: null,
    unite: s.prix,
    variation: null,
    risque: null,
    du: null,
    au: null,
    source: null,
    detail: null,
    reference: false,
    substitut: true,
  }));
  // Sans prix chiffré dans l'analyse, les cours publics de la Data (FRED)
  const cours = maquette?.prix.matieres ?? [];
  if (cours.length && !aUnPrixChiffre(chaine))
    return [
      ...cours.map((p, i): LignePrix => {
        const [du, au] = bornes(p.periode);
        return {
          matiere: p.nom,
          origine: p.origine,
          debut: p.valeurDebut,
          fin: p.valeurFin,
          unite: p.unite,
          variation: p.variationPct,
          risque: risquePrix(p.variationPct),
          du,
          au,
          source: p.source.titre,
          detail: null,
          reference: i === 0,
          substitut: false,
        };
      }),
      ...substituts,
    ];
  if (!chaine) return [];
  const prix = chaine.prix.map((p, i): LignePrix => {
    const [du, au] = bornes(p.periode);
    const variation = p.variationPct ?? null;
    return {
      matiere: p.nom,
      origine: p.origine ?? null,
      debut: p.valeurDebut ?? null,
      fin: p.valeurFin ?? null,
      unite: p.unite ?? null,
      variation,
      risque: risquePrix(variation),
      du,
      au,
      source: p.source || null,
      detail: p.detail || null,
      reference: i === 0,
      substitut: false,
    };
  });
  return [...prix, ...substituts];
}

// L'analyse donne-t-elle au moins un prix chiffré ?
export function aUnPrixChiffre(chaine: Analyse['chaine']): boolean {
  return !!chaine?.prix.some((p) => p.variationPct != null);
}

// L'adresse publique d'une source de prix, quand on sait la construire :
// une série FRED (« FRED WPU01190106 ») ; sinon null, la source reste un nom
export function lienSource(source: string | null): string | null {
  const m = source?.match(/^FRED\s+([A-Z0-9]+)$/);
  return m ? `https://fred.stlouisfed.org/series/${m[1]}` : null;
}
