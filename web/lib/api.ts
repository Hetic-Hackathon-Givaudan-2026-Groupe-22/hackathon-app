// Appels à l'API NestJS, relayés par Next.js sous /api (next.config.ts)

import { messageErreur } from './erreurs';

// Catalogue et fiche des tendances, au format du contrat Data v0.3.0 (ADR 0017),
// plus « suivie » (notre base). Un champ absent vaut null et figure dans manquants.

export type Lieu = {
  pays: 'AE' | 'FR' | 'JP' | 'KR' | 'US';
  nomPays: string;
  ville: string | null;
};

export type Manquant = { champ: string; raison: string };

export type Famille = 'gourmand' | 'fruite' | 'vert' | 'floral';

export type StatutTendance =
  'a_trancher' | 'signal_fort' | 'signal_faible' | 'eteint';

export type TendanceResume = {
  slug: string;
  // false : la Data ne sait pas encore analyser cette tendance
  disponible: boolean;
  nom: string;
  famille: Famille | null;
  statut: StatutTendance | null;
  pourquoi: string | null;
  // Premier marché où le signal apparaît, puis les suivants (M4)
  origine: Lieu | null;
  destinations: Lieu[];
  prochains: Lieu[];
  dureeMois: number | null;
  nbPays: number | null;
  notes: string[] | null;
  matieres: string[] | null;
  // Probabilité « durable » du modèle M2, sur 100
  score: number | null;
  miseAJour: string | null;
  demo: boolean;
  manquants: Manquant[];
  suivie: boolean;
};

export type Source = {
  titre: string;
  editeur: string;
  date: string;
  url: string | null;
  verifiee: boolean;
};

export type Signal = {
  libelle: string;
  valeur: number | string;
  unite: string;
  // Code ISO2 du pays, null si global au modèle
  pays: string | null;
  source: Source;
  demo: boolean;
};

export type Tendance = TendanceResume & {
  description: string;
  signaux: Signal[];
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function lire<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    // Sans réponse JSON, c'est le relais de Next.js : l'API ne répond pas
    throw new ApiError(
      messageErreur(
        body?.message ?? 'API injoignable',
        typeof document === 'undefined' ? 'fr' : document.documentElement.lang,
      ),
      res.status,
    );
  }
  return body as T;
}

export async function apiGet<T>(chemin: string): Promise<T> {
  return lire<T>(await fetch(`/api${chemin}`, { cache: 'no-store' }));
}

export async function apiPost<T>(chemin: string, corps?: unknown): Promise<T> {
  return lire<T>(
    await fetch(`/api${chemin}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corps ?? {}),
    }),
  );
}

async function envoyer<T>(
  methode: 'PATCH' | 'PUT' | 'DELETE',
  chemin: string,
  corps?: unknown,
): Promise<T> {
  return lire<T>(
    await fetch(`/api${chemin}`, {
      method: methode,
      headers: { 'Content-Type': 'application/json' },
      body: corps === undefined ? undefined : JSON.stringify(corps),
    }),
  );
}

export const apiPatch = <T>(chemin: string, corps?: unknown) =>
  envoyer<T>('PATCH', chemin, corps);

export const apiPut = <T>(chemin: string, corps?: unknown) =>
  envoyer<T>('PUT', chemin, corps);

export const apiDelete = <T>(chemin: string) => envoyer<T>('DELETE', chemin);
