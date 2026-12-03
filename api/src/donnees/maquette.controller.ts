import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { z } from 'zod';
import { sansReponse } from './contrat-maquette.js';
import { DonneesSillageService } from './donnees-sillage.service.js';

// Identifiant d'une tendance dans l'URL (ADR 0008)
export const slugMaquetteSchema = z.string().regex(/^[a-z0-9-]{1,60}$/);

// Les chiffres réels des écrans (contrat maquette v0.4.0) : recherches sur 1, 3
// et 6 mois, pics détectés, prévision, cours FRED, règle de décision. Relayés
// du service Data, avec la copie en base en repli (ADR 0017).
@Controller('maquette/tendances')
export class MaquetteController {
  constructor(private readonly donnees: DonneesSillageService) {}

  // GET /api/maquette/tendances
  @Get()
  async lister() {
    const { tendances, ...liste } = await this.donnees.maquette();
    return { ...liste, tendances: tendances.map(sansReponse) };
  }

  // GET /api/maquette/tendances/:slug
  @Get(':slug')
  async lire(@Param('slug', { schema: slugMaquetteSchema }) slug: string) {
    const { tendances, provenance } = await this.donnees.maquette();
    const t = tendances.find((x) => x.slug === slug);
    if (!t) throw new NotFoundException(`Aucune donnée pour ${slug}`);
    return { ...sansReponse(t), provenance };
  }
}
