// Divisions et régions du profil (US-51), les mêmes que l'API
export const DIVISIONS = ['Taste & Wellbeing', 'Fragrance & Beauty'] as const;
export const REGIONS = [
  'Europe',
  'Afrique et Moyen-Orient',
  'Asie-Pacifique',
  'Amérique du Nord',
  'Amérique latine',
] as const;

// « Constance · Consumer Insights, Taste & Wellbeing Europe » (maquette, #whoT)
export function presentation(u: {
  nom: string;
  metier: string | null;
  division: string | null;
  region: string | null;
}): string {
  const prenom = u.nom.trim().split(/\s+/)[0] ?? '';
  const lieu = [u.division, u.region].filter(Boolean).join(' ');
  const poste = [u.metier, lieu].filter(Boolean).join(', ');
  return poste ? `${prenom} · ${poste}` : prenom;
}
