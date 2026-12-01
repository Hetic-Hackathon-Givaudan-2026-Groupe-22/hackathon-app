// Contrat entre l'API et la source des analyses (ADR 0005).
// Le service Data Sillage, avec repli sur sa dernière copie puis le simulateur (ADR 0017).
import type { Chaine, Raison } from '../db/schema.js';

export const ANALYSE_PROVIDER = Symbol('ANALYSE_PROVIDER');

export type TendanceAnalysee = {
  slug: string;
  nom: string;
  famille: string;
  signaux: { libelle: string; valeur: string; source: string; demo: boolean }[];
};

export type SourceProduite = {
  titre: string;
  editeur: string;
  date: string;
  url: string | null;
  verifiee: boolean;
};

export type MessageProduit = {
  tour: number;
  agent: string;
  // Tour du message auquel celui-ci répond
  repondA: number | null;
  relation: 'objecte' | 'nuance' | 'repond' | null;
  contenu: string;
  statut: 'etabli' | 'conteste' | 'ouvert';
  // Position de l'agent après ce tour : 0 = buzz, 100 = durable (US-16)
  position: number;
  sources: SourceProduite[];
};

export type VerdictProduit = {
  propose: 'buzz' | 'durable';
  score: number;
  fiabilite: 'faible' | 'moyenne' | 'elevee';
  explicationFiabilite: string;
  raisons: Raison[];
  reserve: string | null;
};

export type ResultatAnalyse = {
  mode: 'dummy' | 'reel';
  marche: string;
  periode: string;
  messages: MessageProduit[];
  chaine: Chaine;
  verdict: VerdictProduit;
};

// Ce que l'API demande : la tendance et les paramètres du rejeu (US-22)
export type DemandeAnalyse = {
  tendance: TendanceAnalysee;
  periodeMois: 6 | 12 | 24;
  comparer: string[];
};

// D'où vient un résultat (ADR 0017) : calculé ou précalculé par le service
// Data, copie de sa dernière réponse gardée en base, ou simulateur
export type Provenance = 'calculee' | 'precalculee' | 'copie' | 'simulee';

export type Resolution =
  | { etat: 'recue'; provenance: Provenance; resultat: ResultatAnalyse }
  // Le service Data a refusé l'analyse (400, 404, 422) : son message est affiché
  | { etat: 'echec'; message: string };

export interface AnalyseProvider {
  analyser(demande: DemandeAnalyse): Promise<Resolution>;
  // Sans le service : copie gardée en base, sinon simulateur. Sert à résoudre
  // une analyse restée en attente (API redémarrée pendant l'appel)
  horsLigne(demande: DemandeAnalyse): Promise<Resolution>;
}
