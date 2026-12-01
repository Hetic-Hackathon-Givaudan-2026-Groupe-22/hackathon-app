import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { AuthService } from '../auth/auth.service.js';
import { COOKIE_SESSION, lireCookie } from '../auth/cookie.js';
import { DonneesSillageService } from '../donnees/donnees-sillage.service.js';
import { TendancesService } from './tendances.service.js';

// Paramètres de GET /api/tendances, validés par Zod (ADR 0008)
export const rechercheSchema = z.object({
  q: z.string().trim().max(60).optional(),
});

// Identifiant d'une tendance dans l'URL : « pistache », « fleur-oranger »
export const slugSchema = z.string().regex(/^[a-z0-9-]{1,60}$/);

// Paramètres de GET /api/tendances/:slug/courbe (contrat Data v0.3.0)
export const courbeSchema = z.object({
  periodeMois: z.coerce
    .number()
    .pipe(z.union([z.literal(6), z.literal(12), z.literal(24)]))
    .default(24),
  // Mode rejoué : seules les données antérieures à cette date (US-22)
  dateFigee: z.iso.date().optional(),
  // Comparer à une tendance de référence passée (dalgona)
  comparer: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .default(true),
});

@Controller('tendances')
export class TendancesController {
  constructor(
    private readonly tendances: TendancesService,
    private readonly auth: AuthService,
    private readonly donnees: DonneesSillageService,
  ) {}

  // La personne connectée, si elle l'est : ses tendances suivies passent en tête (US-06)
  private async idConnecte(req?: Request): Promise<number | undefined> {
    if (!req) return undefined;
    const u = await this.auth.utilisateurDeSession(
      lireCookie(req.headers.cookie, COOKIE_SESSION),
    );
    return u?.id;
  }

  // GET /api/tendances?q=mot-clé
  @Get()
  async lister(
    @Query({ schema: rechercheSchema }) query: z.infer<typeof rechercheSchema>,
    @Req() req?: Request,
  ) {
    return this.tendances.lister(
      query.q || undefined,
      await this.idConnecte(req),
    );
  }

  // GET /api/tendances/:slug : la fiche (US-13)
  @Get(':slug')
  async fiche(
    @Param('slug', { schema: slugSchema }) slug: string,
    @Req() req?: Request,
  ) {
    const tendance = await this.tendances.trouver(
      slug,
      await this.idConnecte(req),
    );
    if (!tendance) throw new NotFoundException('Tendance introuvable');
    return tendance;
  }

  // GET /api/tendances/:slug/courbe : séries par pays et phases M3 (Constellation)
  @Get(':slug/courbe')
  courbe(
    @Param('slug', { schema: slugSchema }) slug: string,
    @Query({ schema: courbeSchema }) q: z.infer<typeof courbeSchema>,
  ) {
    return this.donnees.courbe(slug, q);
  }

  // GET /api/tendances/:slug/prevision : prochains marchés et risque prix (Alerte)
  @Get(':slug/prevision')
  prevision(@Param('slug', { schema: slugSchema }) slug: string) {
    return this.donnees.prevision(slug);
  }
}
