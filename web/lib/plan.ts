// Types et affichages du plan d'action (US-27)

export type Action = {
  texte: string;
  qui: string;
  echeance: string;
  priorite: 'Haute' | 'Moyenne' | 'Basse';
};

export type Equipe = {
  cle: string;
  nom: string;
  destinataire: string;
  urgence: string;
  conclusion: string;
  actions: Action[];
};

export type Plan = {
  tendance: string;
  verdict: 'buzz' | 'durable';
  score: number;
  decideLe: string;
  equipes: Equipe[];
  disponibles: { cle: string; nom: string; destinataire: string }[];
};

export const CHIP_PRIORITE: Record<Action['priorite'], string> = {
  Haute: 'risk',
  Moyenne: 'wait',
  Basse: 'off',
};

export function chipUrgence(urgence: string): string {
  if (urgence === 'Urgent') return 'risk';
  if (urgence === 'Cette semaine') return 'wait';
  return 'off';
}

// Icône d'équipe de la maquette finale : une lettre sur un fond sombre teinté
const ICONES: Record<string, [string, string]> = {
  achats: ['A', '#433614'],
  commerciaux: ['C', '#35373D'],
  marketing: ['M', '#431420'],
  labos: ['L', '#3D4147'],
  qualite: ['Q', '#34373C'],
  finance: ['F', '#35373D'],
  supply: ['S', '#35373D'],
  region: ['D', '#331443'],
};

export function iconeEquipe(cle: string): [string, string] {
  return ICONES[cle] ?? ['·', '#34373C'];
}

// « 2026-11-19 » -> « 19/11 »
export function jourMois(iso: string): string {
  const [, m, j] = iso.split('-');
  return `${j}/${m}`;
}

// Canaux d'alerte (US-29) : l'envoi est simulé (ADR 0015)
export const CANAUX = [
  {
    cle: 'email',
    nom: 'E-mail',
    aide: 'Adresses séparées par des virgules',
    ico: ['@', '#433114'],
  },
  {
    cle: 'teams',
    nom: 'Teams',
    aide: 'Noms ou canaux, séparés par des virgules',
    ico: ['T', '#35373D'],
  },
  {
    cle: 'slack',
    nom: 'Slack',
    aide: 'Canaux, séparés par des virgules',
    ico: ['#', '#331443'],
  },
] as const;

export type Canal = (typeof CANAUX)[number]['cle'];

// « a@x.fr, b@y.fr ,, » -> ['a@x.fr', 'b@y.fr'], sans doublon
export function listeDestinataires(saisie: string): string[] {
  return [
    ...new Set(
      saisie
        .split(/[,;\n]/)
        .map((d) => d.trim())
        .filter(Boolean),
    ),
  ];
}

// « 2026-11-19 » -> « 19/11/2026 »
export function dateCourte(iso: string): string {
  const [a, m, j] = iso.split('-');
  return `${j}/${m}/${a}`;
}
