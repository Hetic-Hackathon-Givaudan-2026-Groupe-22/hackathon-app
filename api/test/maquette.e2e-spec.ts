import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { demarrerApi } from './setup.js';

// Chiffres réels des écrans (contrat maquette v0.4.0), sans le service Data :
// la copie posée par le seed à partir de ia/maquette
describe('Maquette sur les données réelles (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await demarrerApi();
  });

  afterAll(async () => {
    await app.close();
  });

  it('les 12 tendances, sans la réponse attendue du test à l’aveugle', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/api/maquette/tendances')
      .expect(200);
    expect(body.versionContrat).toBe('0.4.0');
    expect(body.provenance).toBe('copie');
    expect(body.tendances).toHaveLength(12);
    for (const t of body.tendances)
      expect(t).not.toHaveProperty('reponseAttendue');
  });

  it('une tendance : recherches 1 · 3 · 6 mois, pics, prévision, règle', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/api/maquette/tendances/pistache')
      .expect(200);
    expect(body.recherches.variation6mPct).toBe(-16.7);
    expect(body.m1.alertes).toBe(21);
    expect(body.previsionM3.variation6mPct).toBe(14);
    expect(body.regle.criteres[3].libelle).toMatch(/^Prévision/);
    expect(body.diffusion.prochainMarche).toBeNull();
    expect(body).not.toHaveProperty('reponseAttendue');
  });

  it('tendance sans données réelles : 404 ; slug hors format : 400', async () => {
    await request(app.getHttpServer())
      .get('/api/maquette/tendances/fleur-oranger')
      .expect(404);
    await request(app.getHttpServer())
      .get('/api/maquette/tendances/Pas%20un%20slug')
      .expect(400);
  });
});
