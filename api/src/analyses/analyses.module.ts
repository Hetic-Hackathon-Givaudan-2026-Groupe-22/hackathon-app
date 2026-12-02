import { Module } from '@nestjs/common';
import { ANALYSE_PROVIDER } from './analyse-provider.js';
import { AnalyseSillage } from './analyse-sillage.js';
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
    { provide: ANALYSE_PROVIDER, useClass: AnalyseSillage },
  ],
})
export class AnalysesModule {}
