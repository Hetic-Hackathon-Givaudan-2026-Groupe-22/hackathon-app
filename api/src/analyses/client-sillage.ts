// Appels HTTP au service Data Sillage (ia/openapi.yaml v0.3.0, ADR 0017).
// Deux issues possibles hors succès : un refus (le service a répondu « non »)
// ou une panne (pas de réponse, délai dépassé, réponse hors contrat).
import type { z } from 'zod';
import {
  catalogueSchema,
  courbeSchema,
  erreurSchema,
  ficheSchema,
  previsionSchema,
  reponseAnalyseSchema,
  santeSchema,
  type Courbe,
  type Prevision,
  type Sante,
  type ReponseAnalyse,
  type TendanceFiche,
  type TendanceResume,
} from './contrat-sillage.js';
import {
  listeMaquetteSchema,
  type ListeMaquette,
} from '../donnees/contrat-maquette.js';

// 400 hors périmètre, 404 tendance inconnue, 422 données insuffisantes
export class RefusSillage extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export class PanneSillage extends Error {
  // false : le service n'a pas répondu du tout (injoignable, délai dépassé)
  constructor(
    message: string,
    readonly joignable: boolean,
  ) {
    super(message);
  }
}

const REFUS = new Set([400, 404, 422]);

export type OptionsClient = {
  // Adresse du service, sans / final : DATA_URL dans api/.env
  base: string;
  delaiMs: number;
  // Le précalcul vient après un échec du calcul : il doit répondre vite
  delaiPrecalculMs?: number;
  delaiLectureMs?: number;
  fetch?: typeof fetch;
};

export class ClientSillage {
  private readonly fetch: typeof fetch;

  constructor(private readonly o: OptionsClient) {
    this.fetch = o.fetch ?? globalThis.fetch;
  }

  // POST /sillage/analyses : l'analyse calculée (ou précalculée) par le service
  analyser(corps: {
    tendance: string;
    nom: string;
    famille: string;
    periodeMois: number;
    comparer?: string[];
  }): Promise<ReponseAnalyse> {
    return this.appeler('/sillage/analyses', reponseAnalyseSchema, {
      method: 'POST',
      body: JSON.stringify(corps),
    });
  }

  // GET /sillage/analyses/{slug} : l'analyse précalculée, sans relancer le calcul
  precalculee(slug: string): Promise<ReponseAnalyse> {
    return this.appeler(
      `/sillage/analyses/${encodeURIComponent(slug)}`,
      reponseAnalyseSchema,
      {},
      this.o.delaiPrecalculMs ?? 10_000,
    );
  }

  // GET /sillage/tendances : le catalogue (écran Sillages)
  async catalogue(): Promise<TendanceResume[]> {
    const r = await this.appeler(
      '/sillage/tendances',
      catalogueSchema,
      {},
      this.delaiLecture,
    );
    return r.tendances;
  }

  // GET /sillage/tendances/{slug} : la fiche d'une tendance
  fiche(slug: string): Promise<TendanceFiche> {
    return this.appeler(
      `/sillage/tendances/${encodeURIComponent(slug)}`,
      ficheSchema,
      {},
      this.delaiLecture,
    );
  }

  // GET /sillage/tendances/{slug}/courbe : séries par pays et phases M3
  courbe(
    slug: string,
    p: { periodeMois: number; dateFigee?: string; comparer: boolean },
  ): Promise<Courbe> {
    const q = new URLSearchParams({
      periodeMois: String(p.periodeMois),
      comparer: String(p.comparer),
      ...(p.dateFigee ? { dateFigee: p.dateFigee } : {}),
    });
    return this.appeler(
      `/sillage/tendances/${encodeURIComponent(slug)}/courbe?${q}`,
      courbeSchema,
      {},
      this.delaiLecture,
    );
  }

  // GET /sillage/tendances/{slug}/prevision : prochains marchés, risque prix
  prevision(slug: string): Promise<Prevision> {
    return this.appeler(
      `/sillage/tendances/${encodeURIComponent(slug)}/prevision`,
      previsionSchema,
      {},
      this.delaiLecture,
    );
  }

  // GET /sillage/maquette/tendances : les chiffres des écrans (contrat maquette v0.4.0)
  maquette(): Promise<ListeMaquette> {
    return this.appeler(
      '/sillage/maquette/tendances',
      listeMaquetteSchema,
      {},
      this.delaiLecture,
    );
  }

  // GET /sillage/health : modules et sources du service
  sante(): Promise<Sante> {
    return this.appeler('/sillage/health', santeSchema, {}, this.delaiLecture);
  }

  // Lectures du catalogue : une page ne doit pas attendre un service absent
  private get delaiLecture(): number {
    return this.o.delaiLectureMs ?? 5_000;
  }

  private async appeler<T>(
    chemin: string,
    schema: z.ZodType<T>,
    init: RequestInit = {},
    delaiMs = this.o.delaiMs,
  ): Promise<T> {
    let res: Response;
    try {
      res = await this.fetch(`${this.o.base}${chemin}`, {
        ...init,
        headers: {
          'content-type': 'application/json',
          // Le tunnel ngrok de la démo affiche sinon une page d'avertissement
          'ngrok-skip-browser-warning': 'true',
        },
        signal: AbortSignal.timeout(delaiMs),
      });
    } catch (e) {
      throw new PanneSillage(
        `Service Data injoignable : ${(e as Error).name}`,
        false,
      );
    }
    const corps: unknown = await res.json().catch(() => null);
    if (REFUS.has(res.status)) {
      const erreur = erreurSchema.safeParse(corps);
      throw new RefusSillage(
        erreur.success ? erreur.data.message : `Refus du service Data`,
        res.status,
      );
    }
    if (!res.ok)
      throw new PanneSillage(`Service Data : HTTP ${res.status}`, true);
    const lu = schema.safeParse(corps);
    if (!lu.success) {
      // Les premiers écarts au contrat, pour corriger vite avec la Data
      const ecarts = lu.error.issues
        .slice(0, 3)
        .map((i) => `${i.path.join('.')} : ${i.message}`)
        .join(' ; ');
      throw new PanneSillage(`Réponse hors contrat (${ecarts})`, true);
    }
    return lu.data;
  }
}
