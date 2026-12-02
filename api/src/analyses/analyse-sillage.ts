// Source des analyses (ADR 0017) : le service Data Sillage, puis sa dernière
// réponse gardée en base, puis le simulateur. Sans DATA_URL : le simulateur seul.
import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { copiesSillage } from '../db/schema.js';
import type {
  AnalyseProvider,
  DemandeAnalyse,
  Provenance,
  Resolution,
  ResultatAnalyse,
} from './analyse-provider.js';
import { AnalyseSimulee } from './analyse-simulee.js';
import { ClientSillage, PanneSillage, RefusSillage } from './client-sillage.js';
import type { ReponseAnalyse } from './contrat-sillage.js';

export const CLIENT_SILLAGE = Symbol('CLIENT_SILLAGE');

// Le client du service, ou null quand DATA_URL est vide (développement, tests)
export function clientDepuisEnv(
  env: NodeJS.ProcessEnv = process.env,
): ClientSillage | null {
  const base = env.DATA_URL?.trim().replace(/\/+$/, '');
  if (!base) return null;
  const delai = Number(env.DATA_DELAI_MS);
  return new ClientSillage({
    base,
    // 60 s : le délai demandé par le contrat pour POST /sillage/analyses
    delaiMs: Number.isFinite(delai) && delai > 0 ? delai : 60_000,
  });
}

export function cacheActif(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.ANALYSE_CACHE === 'actif';
}

// Le précalcul et la copie ne valent que pour la demande par défaut :
// un rejeu sur 6 mois citerait sinon des chiffres sur 24 mois
export function demandeParDefaut(d: DemandeAnalyse): boolean {
  return d.periodeMois === 24 && d.comparer.length === 0;
}

// La réponse du service, sans ses informations techniques (meta)
export function versResultat(r: ReponseAnalyse): ResultatAnalyse {
  return {
    mode: r.mode,
    marche: r.marche,
    periode: r.periode,
    messages: r.messages,
    chaine: r.chaine,
    verdict: r.verdict,
  };
}

@Injectable()
export class AnalyseSillage implements AnalyseProvider {
  private readonly log = new Logger(AnalyseSillage.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(CLIENT_SILLAGE) private readonly client: ClientSillage | null,
    private readonly simulateur: AnalyseSimulee,
  ) {}

  async analyser(d: DemandeAnalyse): Promise<Resolution> {
    // Sans service Data : le cache des réponses déjà reçues en production
    // (ANALYSE_CACHE=actif, ADR 0019), sinon le simulateur
    if (!this.client) return cacheActif() ? this.horsLigne(d) : this.simulee(d);
    const { tendance } = d;
    const parDefaut = demandeParDefaut(d);

    const client = this.client;
    const calcul = await this.essayer(tendance.slug, () =>
      client.analyser({
        tendance: tendance.slug,
        nom: tendance.nom,
        famille: tendance.famille,
        periodeMois: d.periodeMois,
        ...(d.comparer.length ? { comparer: d.comparer } : {}),
      }),
    );
    if (calcul instanceof RefusSillage)
      return { etat: 'echec', message: calcul.message };
    if (!(calcul instanceof PanneSillage))
      return this.recue(tendance.slug, calcul, parDefaut);

    // Le service répond mais n'a pas pu calculer : son analyse précalculée
    if (parDefaut && calcul.joignable) {
      const pre = await this.essayer(tendance.slug, () =>
        client.precalculee(tendance.slug),
      );
      if (!(pre instanceof Error))
        return this.recue(tendance.slug, pre, true, 'precalculee');
    }
    return this.horsLigne(d);
  }

  // Appel au service : la réponse, ou le refus ou la panne, sans exception
  private async essayer(
    slug: string,
    appel: () => Promise<ReponseAnalyse>,
  ): Promise<ReponseAnalyse | RefusSillage | PanneSillage> {
    try {
      return await appel();
    } catch (e) {
      if (e instanceof RefusSillage) return e;
      this.log.warn(`Analyse ${slug} : ${(e as Error).message}`);
      return e instanceof PanneSillage
        ? e
        : new PanneSillage((e as Error).message, false);
    }
  }

  // Résultat reçu du service ; gardé pour le repli si la demande est par défaut.
  // Une copie impossible à écrire ne fait pas perdre le résultat.
  private async recue(
    slug: string,
    r: ReponseAnalyse,
    garder: boolean,
    provenance: Provenance = r.meta?.source ?? 'calculee',
  ): Promise<Resolution> {
    if (garder)
      await this.garder(slug, r).catch((e: unknown) =>
        this.log.warn(`Copie ${slug} : ${(e as Error).message}`),
      );
    return {
      etat: 'recue',
      provenance,
      resultat: versResultat(r),
    };
  }

  async horsLigne(d: DemandeAnalyse): Promise<Resolution> {
    if (demandeParDefaut(d)) {
      const [copie] = await this.db
        .select()
        .from(copiesSillage)
        .where(eq(copiesSillage.slug, d.tendance.slug));
      if (copie)
        return { etat: 'recue', provenance: 'copie', resultat: copie.resultat };
    }
    return this.simulee(d);
  }

  private simulee(d: DemandeAnalyse): Promise<Resolution> {
    return Promise.resolve({
      etat: 'recue',
      provenance: 'simulee',
      resultat: this.simulateur.analyser(d.tendance),
    });
  }

  // La dernière réponse du service pour cette tendance, gardée pour le repli
  private async garder(slug: string, r: ReponseAnalyse): Promise<void> {
    const resultat = versResultat(r);
    await this.db
      .insert(copiesSillage)
      .values({ slug, resultat })
      .onConflictDoUpdate({
        target: copiesSillage.slug,
        set: { resultat, recueLe: new Date() },
      });
  }
}
