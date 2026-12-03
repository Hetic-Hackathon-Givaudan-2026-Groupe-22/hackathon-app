import type { Analyse, Message } from './analyse';
import type { TendanceResume } from './api';
import { decisionProposee } from './decision';
import { premierePhrase, sourcesIndependantes } from './regle';
import { FIABILITE } from './verdict';
import { aUnPrixChiffre } from './prix';
import {
  pct,
  prevision,
  prixPrincipal,
  raison,
  recherches,
  type TendanceMaquette,
} from './maquette';

// Un chiffre d'une carte d'agent : sa valeur (null = à venir), ce qu'il
// mesure et sur quelle période (US-38, US-66), et le message qui l'explique
export type Chiffre = {
  valeur: string | null;
  // Clé de traduction du libellé, avec ses paramètres
  libelle: string;
  params?: Record<string, string | number>;
  // La valeur est une clé de message (cle) ou un texte à traduire (td)
  traduire?: 'cle' | 'td';
  // Pourquoi la valeur manque (« — »), donné par la Data
  raison?: string;
  tour: number | null;
};

export type CarteAgent = {
  nom: string;
  role: string;
  teinte: string;
  principal: Chiffre;
  secondaires: [Chiffre, Chiffre];
  conclusion: string | null;
  messages: Message[];
};

// Teintes des agents, dans l'ordre du dossier (maquette finale)
export const TEINTES: Record<string, string> = {
  Veilleur: '169,184,245',
  Sceptique: '244,166,183',
  Historien: '120,170,220',
  Acheteur: '246,195,94',
  Stratège: '120,126,142',
};

const signe = (n: number) => `${n > 0 ? '+' : ''}${n}`;

// Les cartes de l'écran Analyse, dans l'ordre où les agents se passent le
// dossier (US-38, US-39) ; chaque chiffre vient de l'analyse ou du catalogue
// Data, jamais inventé (ADR 0017)
export function cartesAgents(
  analyse: Analyse,
  resume: TendanceResume | null | undefined,
  locale = 'fr',
  maquette?: TendanceMaquette,
): CarteAgent[] {
  const messages = analyse.messages ?? [];
  const v = analyse.verdict;
  const de = (agent: string) => messages.filter((m) => m.agent === agent);
  const tourDe = (agent: string) => de(agent)[0]?.tour ?? null;
  const nombre = (n: number) => n.toLocaleString(locale);
  // Le prix de l'analyse, sinon le cours public de la Data (FRED)
  const prix =
    (maquette && !aUnPrixChiffre(analyse.chaine)
      ? prixPrincipal(maquette)
      : null) ?? analyse.chaine?.prix[0];
  const sources = sourcesIndependantes(messages);

  const m = maquette;
  const chiffres: Record<string, [Chiffre, Chiffre, Chiffre]> = {
    Veilleur: m
      ? [
          {
            valeur: nombre(m.m1.alertes),
            libelle: 'ag_pics',
            tour: tourDe('Veilleur'),
          },
          {
            valeur: pct(recherches(m)[2], locale),
            libelle: 'ag_recherches_6',
            tour: tourDe('Veilleur'),
          },
          {
            valeur:
              m.diffusion.dureeMois != null
                ? nombre(m.diffusion.dureeMois)
                : null,
            libelle: 'ag_mois_signal',
            tour: tourDe('Veilleur'),
          },
        ]
      : [
          {
            valeur: resume?.nbPays != null ? nombre(resume.nbPays) : null,
            libelle: 'ag_pays_recherchee',
            tour: tourDe('Veilleur'),
          },
          {
            valeur: resume?.dureeMois != null ? nombre(resume.dureeMois) : null,
            libelle: 'ag_mois_signal',
            tour: tourDe('Veilleur'),
          },
          {
            valeur: resume?.origine?.nomPays ?? null,
            libelle: 'ag_pays_depart',
            traduire: 'td',
            tour: tourDe('Veilleur'),
          },
        ],
    Sceptique: [
      {
        valeur: nombre(sources.length),
        libelle: 'ag_sources_independantes',
        tour: tourDe('Sceptique'),
      },
      {
        valeur: v ? FIABILITE[v.fiabilite].libelle : null,
        libelle: 'ag_fiabilite',
        traduire: 'td',
        tour: tourDe('Sceptique'),
      },
      {
        valeur: nombre(messages.filter((m) => m.statut === 'conteste').length),
        libelle: 'ag_arguments_contestes',
        tour: tourDe('Sceptique'),
      },
    ],
    Historien: [
      {
        valeur: resume ? nombre(resume.destinations.length) : null,
        libelle: 'ag_marches_touches',
        tour: tourDe('Historien'),
      },
      resume?.prochains.length || !m
        ? {
            valeur: resume?.prochains.length
              ? nombre(resume.prochains.length)
              : null,
            libelle: 'ag_prochains_marches',
            tour: tourDe('Historien'),
          }
        : {
            // Aucun modèle validé ne le prédit : « — », jamais une estimation
            valeur: '—',
            libelle: 'ag_prochain_marche',
            raison: raison(m, 'diffusion.prochainMarche', locale) ?? undefined,
            tour: tourDe('Historien'),
          },
      {
        valeur: resume?.dureeMois != null ? nombre(resume.dureeMois) : null,
        libelle: 'ag_mois_presence',
        tour: tourDe('Historien'),
      },
    ],
    Acheteur: [
      {
        valeur:
          prix?.variationPct != null
            ? `${signe(Number(prix.variationPct.toFixed(1)))} %`.replace(
                '.',
                locale === 'fr' ? ',' : '.',
              )
            : null,
        libelle: prix?.periode ? 'ag_prix_variation' : 'ag_prix_matiere',
        params: { matiere: prix?.nom ?? '', periode: prix?.periode ?? '' },
        tour: tourDe('Acheteur'),
      },
      {
        valeur:
          prix?.valeurFin != null
            ? `${nombre(prix.valeurFin)}${prix.unite ? ` ${prix.unite}` : ''}`
            : null,
        libelle: 'ag_dernier_prix',
        tour: tourDe('Acheteur'),
      },
      {
        valeur: analyse.chaine?.substituts?.length
          ? nombre(analyse.chaine.substituts.length)
          : null,
        libelle: 'ag_substituts',
        tour: tourDe('Acheteur'),
      },
    ],
    Stratège: [
      {
        valeur: v ? `${v.score}/100` : null,
        libelle: 'ag_score',
        tour: tourDe('Stratège'),
      },
      {
        valeur: v ? `vd_${decisionProposee(v)}` : null,
        libelle: 'ag_proposition',
        traduire: 'cle',
        tour: tourDe('Stratège'),
      },
      m
        ? {
            valeur: pct(prevision(m)[2], locale),
            libelle: 'ag_prevision_6',
            tour: tourDe('Stratège'),
          }
        : {
            valeur: v ? nombre(v.raisons.length) : null,
            libelle: 'ag_raisons',
            tour: tourDe('Stratège'),
          },
    ],
  };

  // L'ordre du dossier : celui des agents de l'analyse
  return analyse.agents.map((a) => {
    const [principal, s1, s2] = chiffres[a.nom] ?? [
      { valeur: null, libelle: 'ag_chiffre', tour: null },
      { valeur: null, libelle: 'ag_chiffre', tour: null },
      { valeur: null, libelle: 'ag_chiffre', tour: null },
    ];
    const siens = de(a.nom);
    const dernier = siens.at(-1);
    return {
      nom: a.nom,
      role: a.role,
      teinte: TEINTES[a.nom] ?? '150,156,172',
      principal,
      secondaires: [s1, s2],
      conclusion: dernier ? premierePhrase(dernier.contenu) : null,
      messages: siens,
    };
  });
}

// « Stratège » -> « stratege » : la clé des textes d'un agent
export function cleAgent(nom: string): string {
  return nom
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}
