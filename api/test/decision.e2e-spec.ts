import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { connecter, demarrerApi } from './setup.js';

// Test fonctionnel de la décision Suivre, Surveiller ou Ne pas suivre (US-70)
describe('Décision sur le verdict (e2e)', () => {
  let app: INestApplication<App>;
  let cookie: string[];

  const lancer = async (tendance: string) => {
    process.env.ANALYSE_DUREE_MS = '0';
    const { body } = await request(app.getHttpServer())
      .post('/api/analyses')
      .send({ tendance });
    return body.id as number;
  };
  const decider = (id: number, corps: object) =>
    request(app.getHttpServer())
      .post(`/api/analyses/${id}/verdict/decision`)
      .set('Cookie', cookie)
      .send(corps);

  beforeAll(async () => {
    app = await demarrerApi();
    cookie = await connecter(app);
  });

  afterAll(async () => {
    delete process.env.ANALYSE_DUREE_MS;
    await app.close();
  });

  it('suivre ce que propose Sillage valide le verdict', async () => {
    const id = await lancer('pistache');
    const { body } = await decider(id, { decision: 'suivre' }).expect(200);
    expect(body.verdict).toMatchObject({
      propose: 'durable',
      statut: 'valide',
      decision: 'suivre',
      final: 'durable',
      decidePar: 'Camille Testeuse',
    });
  });

  it('surveiller, puis passer à suivre', async () => {
    const id = await lancer('pistache');
    const surveiller = await decider(id, {
      decision: 'surveiller',
      justification: 'Une seule source pour l’instant',
    }).expect(200);
    expect(surveiller.body.verdict).toMatchObject({
      statut: 'modifie',
      decision: 'surveiller',
      final: null,
      justification: 'Une seule source pour l’instant',
    });
    const suivre = await decider(id, { decision: 'suivre' }).expect(200);
    expect(suivre.body.verdict).toMatchObject({
      statut: 'valide',
      decision: 'suivre',
    });
  });

  it('une décision prise ne se change plus, sauf de Surveiller à Suivre (409)', async () => {
    const id = await lancer('pistache');
    await decider(id, { decision: 'ignorer' }).expect(200);
    await decider(id, { decision: 'suivre' }).expect(409);
  });

  it('refuse une décision inconnue et demande une session', async () => {
    const id = await lancer('pistache');
    await decider(id, { decision: 'peut-etre' }).expect(400);
    await request(app.getHttpServer())
      .post(`/api/analyses/${id}/verdict/decision`)
      .send({ decision: 'suivre' })
      .expect(401);
  });

  it('une décision d’avant la maquette finale reste lisible (decision null)', async () => {
    const id = await lancer('pistache');
    await request(app.getHttpServer())
      .post(`/api/analyses/${id}/verdict/validation`)
      .set('Cookie', cookie)
      .expect(200);
    const relu = await request(app.getHttpServer()).get(`/api/analyses/${id}`);
    expect(relu.body.verdict).toMatchObject({
      statut: 'valide',
      decision: null,
    });
  });

  it('l’équipe retrouve qui a tranché quoi et quand (US-58)', async () => {
    const id = await lancer('pistache');
    await decider(id, { decision: 'surveiller' }).expect(200);
    await request(app.getHttpServer())
      .get('/api/analyses/decisions')
      .expect(401);
    const { body } = await request(app.getHttpServer())
      .get('/api/analyses/decisions')
      .set('Cookie', cookie)
      .expect(200);
    expect(body[0]).toMatchObject({
      analyseId: id,
      decision: 'surveiller',
      decidePar: 'Camille Testeuse',
    });
  });
});
