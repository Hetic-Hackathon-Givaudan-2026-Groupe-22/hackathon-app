import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { demarrerApi } from './setup.js';

// Courbes, prévision et santé du service Data (ADR 0017), sans le service :
// la copie posée par le seed à partir des exemples du contrat v0.3.0
describe('Courbes, prévision et santé (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await demarrerApi();
  });

  afterAll(async () => {
    await app.close();
  });

  it('courbes de recherche par pays et phases M3, sur 24 mois', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/api/tendances/pistache/courbe')
      .expect(200);
    expect(body.provenance).toBe('copie');
    expect(body.pays.map((p: { code: string }) => p.code)).toEqual([
      'AE',
      'FR',
      'JP',
      'KR',
      'US',
    ]);
    expect(body.pays[0].points).toHaveLength(24);
    expect(body.comparaison.slug).toBe('dalgona');
    expect(body.avertissement.length).toBeGreaterThan(10);
  });

  it('mode rejoué : 12 mois figés au 31/12/2023', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/api/tendances/pistache/courbe?periodeMois=12&dateFigee=2023-12-31')
      .expect(200);
    expect(body.dateFigee).toBe('2023-12-31');
    expect(body.pays[0].points).toHaveLength(12);
  });

  it('sans service ni copie pour ces paramètres : 503', async () => {
    await request(app.getHttpServer())
      .get('/api/tendances/pistache/courbe?periodeMois=6')
      .expect(503);
  });

  it('refuse des paramètres hors contrat (Zod)', async () => {
    await request(app.getHttpServer())
      .get('/api/tendances/pistache/courbe?periodeMois=7')
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/tendances/pistache/courbe?dateFigee=hier')
      .expect(400);
  });

  it('prévision : le risque prix de la pistache, sourcé', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/api/tendances/pistache/prevision')
      .expect(200);
    expect(body.risquePrix.niveau).toBe('eleve');
    expect(body.risquePrix.source.editeur).toBe('FRED (BLS)');
    expect(body.manquants.map((m: { champ: string }) => m.champ)).toContain(
      'prochainsMarches',
    );
  });

  it('santé du service : modules et sources', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/api/donnees/sante')
      .expect(200);
    expect(body.modules.m5).toBe('indisponible');
    expect(body.sources.length).toBeGreaterThanOrEqual(5);
  });
});
