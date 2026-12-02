import type { Analyse } from './analyse';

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

// Niveau de risque du prix sur un an, seuils de la maquette finale
export function risquePrix(variation: number | null): LignePrix['risque'] {
  if (variation === null) return null;
  const v = Math.abs(variation);
  return v >= 25 ? 'eleve' : v >= 10 ? 'moyen' : 'faible';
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
export function lignesPrix(chaine: Analyse['chaine']): LignePrix[] {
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
  const substituts = (chaine.substituts ?? []).map((s): LignePrix => ({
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
  return [...prix, ...substituts];
}

// L'adresse publique d'une source de prix, quand on sait la construire :
// une série FRED (« FRED WPU01190106 ») ; sinon null, la source reste un nom
export function lienSource(source: string | null): string | null {
  const m = source?.match(/^FRED\s+([A-Z0-9]+)$/);
  return m ? `https://fred.stlouisfed.org/series/${m[1]}` : null;
}
