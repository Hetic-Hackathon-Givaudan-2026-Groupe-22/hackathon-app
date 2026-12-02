import { Module } from '@nestjs/common';
import { DonneesController } from './donnees.controller.js';
import { DonneesSillageService } from './donnees-sillage.service.js';

@Module({
  controllers: [DonneesController],
  providers: [DonneesSillageService],
  exports: [DonneesSillageService],
})
export class DonneesModule {}
