import type { Verdict } from './analyse';

// La décision de la personne, distincte du verdict proposé (buzz ou durable) :
// Suivre, Surveiller ou Ne pas suivre (maquette finale, US-70, US-75)
export type Decision = 'suivre' | 'surveiller' | 'ignorer';

export const DECISIONS: Decision[] = ['suivre', 'surveiller', 'ignorer'];

// Ce que propose le Stratège : le contrat Data ne dit que buzz ou durable,
// jamais « Surveiller » (ADR 0017)
export function decisionProposee(v: Pick<Verdict, 'propose'>): Decision {
  return v.propose === 'durable' ? 'suivre' : 'ignorer';
}

// Décision prise sur un verdict ; les décisions d'avant la maquette finale ne
// portaient que buzz ou durable : durable valait Suivre, buzz Ne pas suivre
export function decisionPrise(
  v: Pick<Verdict, 'statut' | 'final' | 'propose' | 'decision'> | undefined,
): Decision | null {
  if (!v || v.statut === 'propose') return null;
  if (v.decision) return v.decision;
  const retenu = v.statut === 'modifie' && v.final ? v.final : v.propose;
  return retenu === 'durable' ? 'suivre' : 'ignorer';
}

// Étiquette de l'état de la décision (barre de tendance, tableau des tendances)
export function etatDecision(v: Verdict | undefined): {
  cle: 'decision_attendue' | 'decision_suivie' | 'decision_surveillee';
  classe: 'go' | 'wait' | 'todo';
} | null {
  if (!v) return null;
  const d = decisionPrise(v);
  if (!d) return { cle: 'decision_attendue', classe: 'todo' };
  if (d === 'suivre') return { cle: 'decision_suivie', classe: 'go' };
  if (d === 'surveiller') return { cle: 'decision_surveillee', classe: 'wait' };
  return null;
}
