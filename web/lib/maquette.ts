import type { Maillon } from './analyse';
import type { Courbe } from './rejeu';

// Les chiffres réels des écrans (contrat maquette v0.4.0 de la Data), servis par
// GET /api/maquette/tendances : recherches sur 1, 3 et 6 mois, pics détectés,
// prévision, cours FRED, règle de décision. Une valeur null s'affiche « — »
// avec sa raison, jamais remplacée (ADR 0017).

export type Pays = 'AE' | 'FR' | 'JP' | 'KR' | 'US';
type SourceMaquette = {
  titre: string;
  editeur: string;
  url: string;
  date: string;
};
export type PointIndice = { mois: string; indice: number | null };

export type DecisionPrevision =
  | 'ABSTENTION_QUALITE'
  | 'MAINTIEN_RELATIF_PROBABLE_6M'
  | 'REVUE_INCERTITUDE'
  | 'REVUE_M2_NON_VALIDEE'
  | 'RISQUE_ESSOUFFLEMENT_A_VERIFIER';

export type Stade =
  'emergence' | 'croissance' | 'plateau' | 'repli' | 'faible_attention';

export type MatierePrix = {
  nom: string;
  origine: string;
  valeurDebut: number;
  valeurFin: number;
  unite: string;
  variationPct: number;
  periode: string;
  serieFred: string;
  source: SourceMaquette;
};

export type TendanceMaquette = {
  slug: string;
  nom: string;
  pourquoi: string;
  miseAJour: string;
  diffusion: {
    origine: { pays: Pays; nomPays: string } | null;
    destinations: { pays: Pays; nomPays: string }[];
    dureeMois: number | null;
    nbPays: number | null;
    prochainMarche: null;
    source: SourceMaquette;
  };
  recherches: {
    indiceActuel: number | null;
    variation1mPct: number | null;
    variation3mPct: number | null;
    variation6mPct: number | null;
    methode: string;
    parPays: {
      pays: Pays;
      indice: number;
      variation1mPct: number | null;
      variation3mPct: number | null;
      variation6mPct: number | null;
      stade: Stade | null;
      depuis: string | null;
    }[];
    serieMensuelle: PointIndice[];
    source: SourceMaquette;
  };
  previsionM3: {
    variation6mPct: number | null;
    decisionMajoritaire: DecisionPrevision | null;
    nbPaysMaintien: number;
    nbPays: number;
    parPays: {
      pays: Pays;
      mPlus1: PointIndice;
      mPlus3: PointIndice;
      mPlus6: PointIndice;
      decision: DecisionPrevision | null;
    }[];
    avertissement: string;
    source: SourceMaquette;
  };
  m1: {
    alertes: number;
    paysAvecAlerte: number;
    derniereAlerte: string | null;
    source: SourceMaquette;
  };
  m2: {
    score: number;
    classification: string | null;
    statut: 'exploitable_sous_reserve' | 'revue_demandee';
  };
  prix: {
    matieres: MatierePrix[];
    risque: 'faible' | 'moyen' | 'eleve' | null;
    avertissement: string;
  };
  sources: {
    nombreIndependantes: number;
    liste: string[];
    sourceUnique: boolean;
    fiabilite: 'faible' | 'moyenne' | 'elevee';
    explication: string;
  };
  regle: {
    criteres: { libelle: string; ok: boolean; valeur: string }[];
    nbCriteres: number;
    conclusion: 'suivre' | 'surveiller' | 'ne_pas_suivre';
    rappel: string;
  };
  manquants: { champ: string; raison: string }[];
};

export type ListeMaquette = {
  versionContrat: string;
  miseAJour: string;
  tendances: TendanceMaquette[];
};

// Trois horizons : 1, 3 et 6 mois (en %), null quand la Data ne compare pas
export type Horizons = [number | null, number | null, number | null];

export function mediane(valeurs: (number | null)[]): number | null {
  const v = valeurs
    .filter((x): x is number => x !== null)
    .sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

const arrondi = (x: number | null) =>
  x === null ? null : Math.round(x * 10) / 10;

// Recherches sur 1, 3 et 6 mois : médiane des pays, calculée par la Data
export function recherches(t: TendanceMaquette): Horizons {
  const r = t.recherches;
  return [r.variation1mPct, r.variation3mPct, r.variation6mPct];
}

// Prévision à 1, 3 et 6 mois : indice prévu contre indice actuel, médiane des
// pays (même calcul que la maquette). La Data donne le 6 mois ; le 1 et le
// 3 mois se déduisent de ses prévisions par pays. Un indice de départ sous
// 5/100 n'est pas comparé, comme pour les recherches.
export function prevision(t: TendanceMaquette): Horizons {
  const actuel = new Map(t.recherches.parPays.map((p) => [p.pays, p.indice]));
  const horizon = (k: 'mPlus1' | 'mPlus3') =>
    arrondi(
      mediane(
        t.previsionM3.parPays.map((p) => {
          const base = actuel.get(p.pays);
          const prevu = p[k].indice;
          return base === undefined || base < 5 || prevu === null
            ? null
            : (prevu / base - 1) * 100;
        }),
      ),
    );
  return [horizon('mPlus1'), horizon('mPlus3'), t.previsionM3.variation6mPct];
}

// « +14,5 % », « −16,7 % » ; « — » sans valeur
export function pct(v: number | null, locale = 'fr'): string {
  if (v === null) return '—';
  const n = Math.abs(v).toLocaleString(locale, { maximumFractionDigits: 1 });
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${n} %`;
}

// Sens d'une variation, pour la couleur
export const sens = (v: number | null): 'up' | 'dn' | '' =>
  v === null ? '' : v < 0 ? 'dn' : 'up';

// La raison d'une valeur absente, donnée par la Data (manquants), sinon la
// méthode de calcul quand c'est elle qui explique l'absence
export function raison(
  t: TendanceMaquette,
  champ: string,
  locale = 'fr',
): string | null {
  const r = t.manquants.find((m) => m.champ === champ)?.raison ?? null;
  // La Data écrit ses raisons en français (US-79)
  return r && locale !== 'fr' ? (RAISONS_EN[champ] ?? r) : r;
}

const RAISONS_EN: Record<string, string> = {
  'diffusion.prochainMarche':
    'No validated model predicts arrival in a new market; the 5 tracked markets already have a signal.',
  notes: 'Taste notes: to be provided by Product (olfactive catalogue).',
  matieresProduct:
    'Raw materials and substitute: to be provided by Product; only materials with a public price are listed.',
  produitsEnRayon:
    'Open Food Facts / CAA product counts per trend and country not exported: not provided rather than estimated.',
  partLancements: 'No launch series: not provided.',
  villes: 'Google Trends is measured by country: no cities.',
};

// La matière dont le cours public sert de repère (la première listée)
export function prixPrincipal(t: TendanceMaquette): MatierePrix | null {
  return t.prix.matieres[0] ?? null;
}

// Clés des libellés : jamais de code de modèle à l'écran (« M3 », « M4 »…)
export const CLE_DECISION = {
  MAINTIEN_RELATIF_PROBABLE_6M: 'mq_dec_maintien',
  REVUE_INCERTITUDE: 'mq_dec_incertain',
  REVUE_M2_NON_VALIDEE: 'mq_dec_a_revoir',
  RISQUE_ESSOUFFLEMENT_A_VERIFIER: 'mq_dec_essoufflement',
  ABSTENTION_QUALITE: 'mq_dec_insuffisant',
} as const satisfies Record<DecisionPrevision, string>;

export const CLE_STADE = {
  emergence: 'mq_stade_emergence',
  croissance: 'mq_stade_croissance',
  plateau: 'mq_stade_plateau',
  repli: 'mq_stade_repli',
  faible_attention: 'mq_stade_faible',
} as const satisfies Record<Stade, string>;

// La conclusion de la règle, dans les décisions de l'application
export const DECISION_REGLE = {
  suivre: 'suivre',
  surveiller: 'surveiller',
  ne_pas_suivre: 'ignorer',
} as const;

// Valeur d'un critère de la règle : la Data écrit le code de la décision de
// prévision (« MAINTIEN_RELATIF_PROBABLE_6M ») ; on affiche son libellé
export function valeurCritere(
  valeur: string,
): { cle: (typeof CLE_DECISION)[DecisionPrevision] } | { texte: string } {
  return valeur in CLE_DECISION
    ? { cle: CLE_DECISION[valeur as DecisionPrevision] }
    : { texte: valeur };
}

// Les recherches mois par mois, sur les n derniers mois (courbe « Rejouer »)
export function serie(t: TendanceMaquette, mois: number): PointIndice[] {
  return t.recherches.serieMensuelle.slice(-mois);
}

// Les entrées de la règle de décision, telles que la Data les calcule
export function entreesRegle(t: TendanceMaquette) {
  return {
    score: t.m2.score,
    sources: t.sources.nombreIndependantes,
    pays: t.diffusion.nbPays,
    maintien:
      t.previsionM3.decisionMajoritaire === 'MAINTIEN_RELATIF_PROBABLE_6M',
  };
}

// Les textes de la Data citent leurs modèles par code (« Le modèle M2 V4.3
// classe… ») : l'écran les nomme par ce qu'ils font
const CODES: [RegExp, string][] = [
  [/\bmodèle M2(?: V[\d.]+)?/g, 'modèle « buzz ou durable »'],
  [/\bM2(?: V[\d.]+)?\b/g, '« buzz ou durable »'],
  [/\bM1(?: v[\d.]+)?\b/g, 'détection des pics'],
  [/\bM3(?: v[\d.]+| gelé)?\b/g, 'prévision'],
  [/\bM4(?: v[\d.]+)?\b/g, 'diffusion entre pays'],
];

export function sansCodeModele(texte: string): string {
  return CODES.reduce((s, [re, nom]) => s.replace(re, nom), texte);
}

// Un cours FRED au format d'un maillon de la chaîne de l'analyse ; le détail
// rappelle que c'est un repère de marché, pas le prix payé par Givaudan
export function maillonPrix(t: TendanceMaquette): Maillon | null {
  const p = prixPrincipal(t);
  return p
    ? {
        nom: p.nom,
        detail: t.prix.avertissement,
        source: p.source.titre,
        valeurDebut: p.valeurDebut,
        valeurFin: p.valeurFin,
        unite: p.unite,
        variationPct: p.variationPct,
        periode: p.periode,
        origine: p.origine,
      }
    : null;
}

// Le « Rejouer » sur la vraie série Google Trends 2019-01 → 2026-10 (médiane
// des pays, calculée par la Data), proposée avant les séries de chaque pays
export const CODE_MEDIANE = 'MED';

export function avecSerieLongue(
  courbe: Courbe | null,
  t: TendanceMaquette,
  nomMediane: string,
): Courbe {
  const mediane = {
    code: CODE_MEDIANE,
    nomPays: nomMediane,
    points: t.recherches.serieMensuelle.flatMap((p) =>
      p.indice === null ? [] : [{ date: p.mois, indice: p.indice }],
    ),
  };
  const base: Courbe = courbe ?? {
    slug: t.slug,
    periodeMois: mediane.points.length,
    dateFigee: null,
    pays: [],
    phases: [],
    comparaison: null,
    avertissement: t.recherches.methode,
  };
  return {
    ...base,
    pays: [mediane, ...base.pays.filter((s) => s.code !== CODE_MEDIANE)],
  };
}
