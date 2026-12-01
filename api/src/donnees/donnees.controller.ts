import { Controller, Get } from '@nestjs/common';
import { DonneesSillageService } from './donnees-sillage.service.js';

// Écran Données : ce que le service Data reçoit et calcule (ADR 0017)
@Controller('donnees')
export class DonneesController {
  constructor(private readonly donnees: DonneesSillageService) {}

  // GET /api/donnees/sante : modules M1 à M5 et sources du service Data
  @Get('sante')
  sante() {
    return this.donnees.sante();
  }
}
