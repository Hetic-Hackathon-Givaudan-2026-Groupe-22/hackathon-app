import { Module } from '@nestjs/common';
import { DonneesController } from './donnees.controller.js';
import { MaquetteController } from './maquette.controller.js';
import { DonneesSillageService } from './donnees-sillage.service.js';

@Module({
  controllers: [DonneesController, MaquetteController],
  providers: [DonneesSillageService],
  exports: [DonneesSillageService],
})
export class DonneesModule {}
