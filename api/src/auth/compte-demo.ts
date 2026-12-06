// Compte de démonstration (ADR 0012) : valeurs de test publiques, jamais un vrai
// compte. Créé par le seed, et au besoin par POST /api/auth/demo.
export const COMPTE_DEMO = {
  nom: 'Camille Martin',
  email: 'camille.martin@sillage.test',
  motDePasse: 'sillage-demo-2026',
  metier: 'Consumer Insights',
  suivies: ['pistache', 'matcha'],
} as const;

export const estCompteDemo = (email: string) =>
  email.toLowerCase() === COMPTE_DEMO.email;
