// Hub de données du design (vue Données) : ce qui entre dans Sillage, ce qui
// en sort vers chaque équipe. Les sources publiques et leur état viennent du
// service Data (GET /api/donnees/sante) ; les données internes de Givaudan ne
// sont pas branchées, et l'écran le dit. Les équipes en sortie sont la cible.

export type SourceSante = {
  cle: string;
  nom: string;
  statut: 'connecte' | 'a_connecter' | 'indisponible';
  miseAJour: string | null;
  raison?: string;
};

export type Sante = {
  status: 'ok' | 'degrade' | 'ko';
  versionContrat: string;
  modules: Record<string, 'ok' | 'indisponible'>;
  sources: SourceSante[];
  provenance?: 'service' | 'copie';
};

// Données internes de Givaudan : clés des textes (messages/*.json)
export const INTERNES = [
  'stocks',
  'achats',
  'crm',
  'referentiel',
  'briefs',
  'panels',
  'formules',
  'fournisseurs',
] as const;

export type Equipe = {
  cle: string;
  outil: string;
  // Sources qu'elle reçoit : clés du service Data ou internes
  entrees: string[];
  canaux: string[];
};

export const EQUIPES: Equipe[] = [
  {
    cle: 'achats',
    outil: 'SAP Ariba',
    entrees: ['fred', 'stocks', 'achats'],
    canaux: ['API', 'Export Excel'],
  },
  {
    cle: 'commerciaux',
    outil: 'Salesforce',
    entrees: ['google_trends', 'crm'],
    canaux: ['API', 'Teams'],
  },
  {
    cle: 'marketing',
    outil: 'Power BI',
    entrees: ['google_trends', 'wikipedia', 'reseaux_sociaux'],
    canaux: ['API', 'Tableau de bord'],
  },
  {
    cle: 'labos',
    outil: 'Notion',
    entrees: ['google_trends', 'referentiel', 'formules'],
    canaux: ['API', 'MCP'],
  },
  {
    cle: 'direction',
    outil: 'Assistant IA (MCP)',
    entrees: ['google_trends', 'fred', 'stocks', 'crm'],
    canaux: ['MCP'],
  },
  {
    cle: 'supply',
    outil: 'SAP',
    entrees: ['fred', 'stocks', 'fournisseurs'],
    canaux: ['API'],
  },
  {
    cle: 'innovation',
    outil: 'Notion',
    entrees: ['google_trends', 'open_food_facts', 'briefs', 'panels'],
    canaux: ['API', 'MCP'],
  },
  {
    cle: 'data',
    outil: 'Data lake',
    entrees: ['google_trends', 'fred', 'wikipedia', 'open_food_facts'],
    canaux: ['API', 'Export'],
  },
];

// Pastille d'une source, comme dans le design
export function chipSource(statut: SourceSante['statut']): {
  chip: string;
  cle: string;
} {
  if (statut === 'connecte') return { chip: 'go', cle: 'connecte' };
  if (statut === 'a_connecter') return { chip: 'wait', cle: 'a_connecter' };
  return { chip: 'off', cle: 'indisponible' };
}

// Une entrée alimente-t-elle l'équipe choisie ?
export function alimente(equipe: Equipe, cle: string): boolean {
  return equipe.entrees.includes(cle);
}
