import { Inject, Injectable, Logger } from '@nestjs/common';
import { asc, desc, eq, ilike, inArray, or, sql, type SQL } from 'drizzle-orm';
import { CLIENT_SILLAGE } from '../analyses/analyse-sillage.js';
import type { ClientSillage } from '../analyses/client-sillage.js';
import {
  tendanceResumeSchema,
  type TendanceFiche,
  type TendanceResume,
} from '../analyses/contrat-sillage.js';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { catalogueSillage, suivis, tendances } from '../db/schema.js';

// Échappe % et _ : le mot-clé est cherché tel quel (US-10)
export function motifRecherche(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

// « suivie » : choisie par la personne connectée (US-06) ; sans compte, la valeur de démonstration
function suivie(utilisateurId?: number): SQL<boolean> {
  return utilisateurId
    ? sql<boolean>`exists (select 1 from ${suivis} where ${suivis.tendanceId} = ${tendances.id} and ${suivis.utilisateurId} = ${utilisateurId})`
    : sql<boolean>`${tendances.suivie}`;
}

// Une tendance de notre base que le service Data n'a encore jamais décrite
export function resumeAVenir(t: { slug: string; nom: string }): TendanceResume {
  return {
    slug: t.slug,
    disponible: false,
    nom: t.nom,
    famille: null,
    statut: null,
    pourquoi: null,
    origine: null,
    destinations: [],
    prochains: [],
    dureeMois: null,
    nbPays: null,
    notes: null,
    matieres: null,
    score: null,
    miseAJour: null,
    demo: false,
    manquants: [{ champ: '*', raison: 'Pas encore reçue du service Data' }],
  };
}

// Relire le service au plus une fois par minute ; une page ne l'attend pas à chaque affichage
const FRAICHEUR_MS = 60_000;

@Injectable()
export class TendancesService {
  private readonly log = new Logger(TendancesService.name);
  private catalogueLu = 0;
  private readonly fichesLues = new Map<string, number>();

  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(CLIENT_SILLAGE) private readonly client: ClientSillage | null,
  ) {}

  // Liste des tendances au format du contrat Data (ADR 0017) : celles que
  // Camille suit en tête, puis par nom (US-09), filtrée par mot-clé (US-10)
  async lister(q?: string, utilisateurId?: number) {
    await this.rafraichirCatalogue();
    const filtre = q
      ? or(
          ilike(tendances.nom, motifRecherche(q)),
          ilike(tendances.famille, motifRecherche(q)),
        )
      : undefined;
    const lignes = await this.db
      .select({
        slug: tendances.slug,
        nom: tendances.nom,
        suivie: suivie(utilisateurId),
        resume: catalogueSillage.resume,
      })
      .from(tendances)
      .leftJoin(catalogueSillage, eq(catalogueSillage.slug, tendances.slug))
      .where(filtre)
      .orderBy(desc(suivie(utilisateurId)), asc(tendances.nom));
    return lignes.map((l) => ({
      ...(l.resume ?? resumeAVenir(l)),
      suivie: l.suivie,
    }));
  }

  // Fiche d'une tendance (US-13) : le résumé, la description et les signaux sourcés
  async trouver(slug: string, utilisateurId?: number) {
    const [ligne] = await this.db
      .select({ t: tendances, suivie: suivie(utilisateurId) })
      .from(tendances)
      .where(eq(tendances.slug, slug));
    if (!ligne) return undefined;
    await this.rafraichirFiche(slug);
    const [copie] = await this.db
      .select()
      .from(catalogueSillage)
      .where(eq(catalogueSillage.slug, slug));
    const fiche: Omit<TendanceFiche, 'meta'> = copie?.fiche ?? {
      ...(copie?.resume ?? resumeAVenir(ligne.t)),
      description: ligne.t.description,
      signaux: [],
    };
    return { ...fiche, suivie: ligne.suivie };
  }

  private async rafraichirCatalogue(): Promise<void> {
    if (!this.client || Date.now() - this.catalogueLu < FRAICHEUR_MS) return;
    this.catalogueLu = Date.now();
    try {
      const catalogue = await this.client.catalogue();
      const connues = await this.slugsConnus(catalogue.map((t) => t.slug));
      for (const resume of catalogue.filter((t) => connues.has(t.slug))) {
        await this.db
          .insert(catalogueSillage)
          .values({ slug: resume.slug, resume })
          .onConflictDoUpdate({
            target: catalogueSillage.slug,
            set: { resume, recueLe: new Date() },
          });
      }
    } catch (e) {
      this.log.warn(`Catalogue : ${(e as Error).message} ; copie en base`);
    }
  }

  private async rafraichirFiche(slug: string): Promise<void> {
    if (
      !this.client ||
      Date.now() - (this.fichesLues.get(slug) ?? 0) < FRAICHEUR_MS
    )
      return;
    this.fichesLues.set(slug, Date.now());
    try {
      const fiche = await this.client.fiche(slug);
      // La fiche contient le résumé : on le garde aussi pour la liste
      const resume = tendanceResumeSchema.parse(fiche);
      await this.db
        .insert(catalogueSillage)
        .values({ slug, resume, fiche })
        .onConflictDoUpdate({
          target: catalogueSillage.slug,
          set: { resume, fiche, recueLe: new Date() },
        });
    } catch (e) {
      this.log.warn(`Fiche ${slug} : ${(e as Error).message} ; copie en base`);
    }
  }

  // Le catalogue ne garde que les tendances de notre base (suivi, analyses)
  private async slugsConnus(slugs: string[]): Promise<Set<string>> {
    if (!slugs.length) return new Set();
    const lignes = await this.db
      .select({ slug: tendances.slug })
      .from(tendances)
      .where(inArray(tendances.slug, slugs));
    return new Set(lignes.map((l) => l.slug));
  }
}
