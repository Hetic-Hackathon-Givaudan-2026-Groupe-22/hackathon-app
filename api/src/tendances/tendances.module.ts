import { Module } from '@nestjs/common';
import { DonneesModule } from '../donnees/donnees.module.js';
import { TendancesController } from './tendances.controller.js';
import { TendancesService } from './tendances.service.js';

@Module({
  imports: [DonneesModule],
  controllers: [TendancesController],
  providers: [TendancesService],
})
export class TendancesModule {}
