import type { Message, Source, Verdict } from './analyse';
import type { Decision } from './decision';

// Seuils de la maquette finale (US-34, US-75)
export const SEUIL_DURABLE = 70;
export const SEUIL_SURVEILLER = 55;

// Sources indépendantes : les éditeurs extérieurs cités par les agents. Les
// modèles de l'équipe (« Équipe G22 — … ») ne comptent pas comme une source.
export function sourcesIndependantes(messages: Message[]): Source[] {
  const vues = new Map<string, Source>();
  for (const m of messages)
    for (const s of m.sources)
      if (!/^Équipe\b/.test(s.editeur) && !vues.has(s.editeur))
        vues.set(s.editeur, s);
  return [...vues.values()];
}

// Un critère de la règle ; valeur null : la Data ne le fournit pas encore.
// Le 4e critère (contrat maquette v0.4.0) : la prévision dit que l'intérêt se
// maintient à 6 mois (1) ou non (0).
export type Critere = {
  cle: 'score' | 'sources' | 'pays' | 'prevision';
  valeur: number | null;
  seuil: number;
};

export function criteres(d: {
  score: number;
  sources: number;
  pays: number | null;
  maintien: boolean | null;
}): Critere[] {
  return [
    { cle: 'score', valeur: d.score, seuil: SEUIL_DURABLE },
    { cle: 'sources', valeur: d.sources, seuil: 2 },
    { cle: 'pays', valeur: d.pays, seuil: 5 },
    {
      cle: 'prevision',
      valeur: d.maintien === null ? null : Number(d.maintien),
      seuil: 1,
    },
  ];
}

export const critereRempli = (c: Critere) =>
  c.valeur !== null && c.valeur >= c.seuil;

// La règle (US-75) : Suivre à 4 critères sur 4 ; Surveiller avec un score
// d'au moins 55 et au moins 2 critères ; sinon Ne pas suivre. Un critère que
// la Data ne fournit pas ne compte jamais comme rempli (ADR 0017).
export function regle(liste: Critere[]): {
  remplis: number;
  aVenir: number;
  conclusion: Decision;
} {
  const remplis = liste.filter(critereRempli).length;
  const aVenir = liste.filter((c) => c.valeur === null).length;
  const score = liste.find((c) => c.cle === 'score')?.valeur ?? 0;
  const conclusion: Decision =
    remplis === liste.length
      ? 'suivre'
      : score >= SEUIL_SURVEILLER && remplis >= 2
        ? 'surveiller'
        : 'ignorer';
  return { remplis, aVenir, conclusion };
}

// Étiquette du score (US-44) : buzz, tendance durable ou à confirmer ; une
// tendance à source unique est toujours « À confirmer »
export function etiquetteScore(
  v: Pick<Verdict, 'propose' | 'score'>,
  sources: number,
): { cle: 'buzz' | 'durable' | 'a_confirmer'; chip: 'off' | 'go' | 'wait' } {
  if (v.propose === 'buzz') return { cle: 'buzz', chip: 'off' };
  if (sources < 2 || v.score < SEUIL_DURABLE)
    return { cle: 'a_confirmer', chip: 'wait' };
  return { cle: 'durable', chip: 'go' };
}

// Première phrase d'un texte d'agent (conclusion en deux phrases au plus, US-33)
export function premierePhrase(texte: string): string {
  const m = texte.match(/^[\s\S]+?[.!?](?=\s|$)/);
  return (m ? m[0] : texte).trim();
}
