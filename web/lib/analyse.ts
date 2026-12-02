// Types de GET /api/analyses/:id

export type Agent = {
  nom: string;
  role: string;
  statut: 'en_attente' | 'en_cours' | 'termine';
};

export type Source = {
  titre: string;
  editeur: string;
  date: string;
  url: string | null;
  verifiee: boolean;
};

export type Message = {
  tour: number;
  agent: string;
  repondA: number | null;
  relation: 'objecte' | 'nuance' | 'repond' | null;
  contenu: string;
  statut: 'etabli' | 'conteste' | 'ouvert';
  position: number;
  sources: Source[];
};

// Maillon de la chaîne ; les chiffres du prix viennent du contrat Data v0.3.0
export type Maillon = {
  nom: string;
  detail: string;
  source: string;
  valeurDebut?: number | null;
  valeurFin?: number | null;
  unite?: string | null;
  variationPct?: number | null;
  periode?: string | null;
  // Pays d'origine du prix relevé (contrat v0.3)
  origine?: string | null;
  demo?: boolean;
};

// Substitut d'une matière sous tension (US-21) ; prix null = à chiffrer par Data
export type Substitut = {
  matiere: string;
  substitut: string;
  raison: string;
  prix: string | null;
};

export type Verdict = {
  propose: 'buzz' | 'durable';
  score: number;
  fiabilite: 'faible' | 'moyenne' | 'elevee';
  explicationFiabilite: string;
  raisons: { texte: string; messageTour: number }[];
  reserve: string | null;
  statut: 'propose' | 'valide' | 'modifie';
  final: 'buzz' | 'durable' | null;
  // Suivre, Surveiller ou Ne pas suivre (maquette finale) ; null avant elle
  decision?: 'suivre' | 'surveiller' | 'ignorer' | null;
  justification: string | null;
  decidePar: string | null;
  decideLe: string | null;
};

export type Analyse = {
  id: number;
  // null tant que le service Data n'a pas répondu
  mode: 'dummy' | 'reel' | null;
  perimetre: {
    tendance: { slug: string; nom: string };
    marche: string | null;
    periode: string;
  };
  demarreeLe: string;
  // Paramètres du rejeu (US-22)
  parametres?: { periodeMois: number; comparaisons: string[] };
  dureeMs: number;
  ecouleMs: number;
  // echec : le service Data a refusé l'analyse, son message est dans erreur (ADR 0017)
  statut: 'en_cours' | 'terminee' | 'echec';
  erreur?: string | null;
  // D'où vient le résultat : service Data, sa copie gardée, ou simulateur
  provenance?: 'calculee' | 'precalculee' | 'copie' | 'simulee';
  agents: Agent[];
  messages?: Message[];
  chaine?: {
    notes: Maillon[];
    matieres: Maillon[];
    prix: Maillon[];
    substituts?: Substitut[];
  };
  verdict?: Verdict;
};
