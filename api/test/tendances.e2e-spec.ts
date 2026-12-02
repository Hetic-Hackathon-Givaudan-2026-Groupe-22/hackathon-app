import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { demarrerApi } from './setup.js';

// Test fonctionnel des tendances, sur les données de démonstration
describe('Tendances (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await demarrerApi();
  });

  afterAll(async () => {
    await app.close();
  });

  it('US-09 : liste chaque tendance au format du contrat Data (ADR 0017)', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/tendances')
      .expect(200);
    expect(res.body.length).toBeGreaterThanOrEqual(6);
    const pistache = res.body.find(
      (t: { slug: string }) => t.slug === 'pistache',
    );
    expect(pistache).toMatchObject({
      nom: 'Pistache',
      famille: 'gourmand',
      statut: 'a_trancher',
      pourquoi: expect.any(String),
      origine: { pays: 'JP', nomPays: 'Japon', ville: null },
      score: 66,
      demo: true,
      suivie: expect.any(Boolean),
    });
    // Ce que la Data n'a pas encore : déclaré, jamais inventé
    expect(pistache.notes).toBeNull();
    expect(pistache.manquants.map((m: { champ: string }) => m.champ)).toContain(
      'notes',
    );
  });

  it('une tendance que la Data ne sait pas encore analyser est « à venir »', async () => {
    const res = await request(app.getHttpServer()).get('/api/tendances');
    const fleur = res.body.find(
      (t: { slug: string }) => t.slug === 'fleur-oranger',
    );
    expect(fleur).toMatchObject({ disponible: false, statut: null });
  });

  it('US-09 : les tendances suivies sont en tête', async () => {
    const res = await request(app.getHttpServer()).get('/api/tendances');
    const suivies: boolean[] = res.body.map(
      (t: { suivie: boolean }) => t.suivie,
    );
    const premiereNonSuivie = suivies.indexOf(false);
    expect(suivies.slice(premiereNonSuivie)).not.toContain(true);
    expect(suivies[0]).toBe(true);
  });

  it('US-10 : filtre par mot-clé, sans tenir compte des majuscules', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/tendances?q=PIST')
      .expect(200);
    expect(res.body.map((t: { slug: string }) => t.slug)).toEqual(['pistache']);
  });

  it('US-10 : cherche aussi dans la famille', async () => {
    const res = await request(app.getHttpServer()).get(
      '/api/tendances?q=fruit',
    );
    // Les tendances fruitées du contrat v0.3.2 : yuzu, acai-bowl, chamoy-pickle…
    const trouvees = res.body as { slug: string; famille: string }[];
    expect(trouvees.map((t) => t.slug)).toContain('yuzu');
    expect(trouvees.every((t) => t.famille === 'fruite')).toBe(true);
  });

  it('US-10 : aucune tendance ne correspond, liste vide', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/tendances?q=introuvable')
      .expect(200);
    expect(res.body).toEqual([]);
  });

  it('US-10 : un mot-clé trop long est refusé (Zod)', async () => {
    await request(app.getHttpServer())
      .get(`/api/tendances?q=${'x'.repeat(61)}`)
      .expect(400);
  });
});
