import { Global, Module } from '@nestjs/common';
import { CLIENT_SILLAGE, clientDepuisEnv } from './analyse-sillage.js';

// Le client du service Data Sillage (ADR 0017), partagé par les analyses et
// le catalogue des tendances ; null quand DATA_URL est vide
@Global()
@Module({
  providers: [{ provide: CLIENT_SILLAGE, useFactory: () => clientDepuisEnv() }],
  exports: [CLIENT_SILLAGE],
})
export class SillageModule {}
