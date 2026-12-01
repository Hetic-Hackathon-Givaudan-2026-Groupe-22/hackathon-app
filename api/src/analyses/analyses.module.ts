import { Module } from '@nestjs/common';
import { ANALYSE_PROVIDER } from './analyse-provider.js';
import {
  AnalyseSillage,
  CLIENT_SILLAGE,
  clientDepuisEnv,
} from './analyse-sillage.js';
import { AnalyseSimulee } from './analyse-simulee.js';
import { AnalysesController } from './analyses.controller.js';
import { AnalysesService } from './analyses.service.js';

@Module({
  controllers: [AnalysesController],
  exports: [AnalysesService],
  providers: [
    AnalysesService,
    AnalyseSimulee,
    // Service Data Sillage si DATA_URL est renseignée, avec replis (ADR 0017)
    { provide: CLIENT_SILLAGE, useFactory: () => clientDepuisEnv() },
    { provide: ANALYSE_PROVIDER, useClass: AnalyseSillage },
  ],
})
export class AnalysesModule {}
