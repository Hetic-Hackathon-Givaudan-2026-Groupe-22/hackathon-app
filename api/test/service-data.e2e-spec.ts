import { INestApplication } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types.js';
import pg from 'pg';
import { DB } from '../src/database/database.module.js';
import { demarrerApi } from './setup.js';

// Branchement sur le service Data (ADR 0017), contre un faux service qui rejoue
// les réponses livrées avec le contrat v0.3.2 (ia/exemples) et ses exemples
// d'erreur (test/fixtures/contrat-v0.3)
const exemple = (f: string) =>
  readFileSync(
    f.startsWith('erreur-')
      ? join(import.meta.dirname, 'fixtures/contrat-v0.3', f)
      : join(import.meta.dirname, '../../ia/exemples', f),
    'utf8',
  );

const LENTEUR_MS = 1500;
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

function fauxService(): Promise<Server> {
  const serveur = createServer((req, res) => {
    let corps = '';
    req.on('data', (c: Buffer) => (corps += c.toString()));
    req.on('end', () => {
      const envoyer = (status: number, json: string) => {
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(json);
      };
      if (req.method === 'GET' && req.url === '/sillage/health')
        return envoyer(200, exemple('health.json'));
      if (req.url?.startsWith('/sillage/tendances/yuzu/courbe?periodeMois=24'))
        return envoyer(200, exemple('yuzu_courbe.json'));
      if (req.url === '/sillage/tendances/inconnue-data/prevision')
        return envoyer(404, exemple('erreur-404.json'));
      if (req.method === 'GET' && req.url === '/sillage/tendances')
        return envoyer(200, exemple('tendances.json'));
      if (req.method === 'GET' && req.url === '/sillage/tendances/yuzu')
        return envoyer(200, exemple('yuzu_fiche.json'));
      if (req.method === 'GET' && req.url === '/sillage/analyses/matcha')
        return envoyer(200, exemple('matcha_analyse.json'));
      if (req.method !== 'POST' || req.url !== '/sillage/analyses')
        return envoyer(404, exemple('erreur-404.json'));
      const { tendance } = JSON.parse(corps) as { tendance: string };
      if (tendance === 'pistache')
        return envoyer(200, exemple('pistache_analyse.json'));
      if (tendance === 'matcha')
        return envoyer(503, exemple('erreur-503.json'));
      // Calcul lent : l'API rend la main avant la réponse
      if (tendance === 'yuzu' || tendance === 'ube')
        return void setTimeout(
          () => envoyer(200, exemple(`${tendance}_analyse.json`)),
          LENTEUR_MS,
        );
      return envoyer(404, exemple('erreur-404.json'));
    });
  });
  return new Promise((resolve) =>
    serveur.listen(0, '127.0.0.1', () => resolve(serveur)),
  );
}

describe('Service Data Sillage (e2e)', () => {
  let app: INestApplication<App>;
  let serveur: Server;

  beforeAll(async () => {
    serveur = await fauxService();
    const { port } = serveur.address() as AddressInfo;
    process.env.DATA_URL = `http://127.0.0.1:${port}`;
    process.env.ANALYSE_DUREE_MS = '0';
    app = await demarrerApi();
    await viderCopies();
  });

  afterEach(() => {
    delete process.env.ANALYSE_ATTENTE_MS;
    delete process.env.ANALYSE_ABANDON_MS;
  });

  afterAll(async () => {
    // Les réponses du faux service ne doivent pas servir de repli en dev
    await viderCopies();
    delete process.env.DATA_URL;
    delete process.env.ANALYSE_DUREE_MS;
    await app.close();
    serveur.closeAllConnections();
    await new Promise((r) => serveur.close(r));
  });

  const viderCopies = () =>
    app.get<pg.Pool>(DB).query('delete from copies_sillage');

  const lancer = async (tendance: string) => {
    const { body: lance } = await request(app.getHttpServer())
      .post('/api/analyses')
      .send({ tendance })
      .expect(201);
    const { body } = await request(app.getHttpServer())
      .get(`/api/analyses/${lance.id}`)
      .expect(200);
    return body;
  };

  it('affiche le débat et le verdict calculés par le service', async () => {
    const a = await lancer('pistache');
    expect(a.statut).toBe('terminee');
    expect(a.mode).toBe('reel');
    expect(a.provenance).toBe('precalculee');
    expect(a.perimetre.marche).toBe('FR, US, JP, KR, AE');
    expect(a.messages).toHaveLength(7);
    expect(a.messages.at(-1).agent).toBe('Stratège');
    expect(a.verdict).toMatchObject({ propose: 'durable', score: 66 });
    expect(a.chaine.prix[0]).toMatchObject({
      nom: 'Pistache',
      variationPct: 12.1,
    });
  });

  it('un refus du service met l’analyse en échec, avec son message', async () => {
    const a = await lancer('fleur-oranger');
    expect(a.statut).toBe('echec');
    expect(a.erreur).toBe(
      'Aucune série Google Trends collectée pour fleur-oranger',
    );
    expect(a.messages).toBeUndefined();
    expect(
      a.agents.some((x: { statut: string }) => x.statut !== 'termine'),
    ).toBe(true);
  });

  it('service en panne (503) : l’analyse précalculée du service', async () => {
    const a = await lancer('matcha');
    expect(a.statut).toBe('terminee');
    expect(a.provenance).toBe('precalculee');
    expect(a.verdict.propose).toBe('durable');
  });

  it('calcul lent : POST rend la main, l’analyse attend puis se termine', async () => {
    process.env.ANALYSE_ATTENTE_MS = '100';
    const { body: lance } = await request(app.getHttpServer())
      .post('/api/analyses')
      .send({ tendance: 'yuzu' })
      .expect(201);
    const { body: avant } = await request(app.getHttpServer()).get(
      `/api/analyses/${lance.id}`,
    );
    expect(avant.statut).toBe('en_cours');
    expect(avant.mode).toBeNull();
    expect(avant.perimetre.marche).toBeNull();
    expect(avant.messages).toBeUndefined();
    expect(
      avant.agents.every((a: { statut: string }) => a.statut === 'termine'),
    ).toBe(false);

    await attendre(LENTEUR_MS + 300);
    const { body: apres } = await request(app.getHttpServer()).get(
      `/api/analyses/${lance.id}`,
    );
    expect(apres.statut).toBe('terminee');
    expect(apres.verdict.score).toBe(68);
  });

  it('analyse restée en attente trop longtemps : résolue hors ligne', async () => {
    process.env.ANALYSE_ATTENTE_MS = '50';
    const { body: lance } = await request(app.getHttpServer())
      .post('/api/analyses')
      .send({ tendance: 'ube' })
      .expect(201);
    process.env.ANALYSE_ABANDON_MS = '0';
    const { body } = await request(app.getHttpServer()).get(
      `/api/analyses/${lance.id}`,
    );
    expect(body.statut).toBe('terminee');
    expect(body.provenance).toBe('simulee');
    // La réponse tardive du service ne remplace pas le résultat déjà affiché
    await attendre(LENTEUR_MS + 300);
    const { body: ensuite } = await request(app.getHttpServer()).get(
      `/api/analyses/${lance.id}`,
    );
    expect(ensuite.provenance).toBe('simulee');
  });

  it('relaie le catalogue et la fiche du service, et en garde la copie', async () => {
    const avant = new Date();
    const { body: liste } = await request(app.getHttpServer())
      .get('/api/tendances')
      .expect(200);
    expect(
      liste.find((t: { slug: string }) => t.slug === 'matcha'),
    ).toMatchObject({
      statut: 'signal_fort',
      score: 76,
    });
    const { body: fiche } = await request(app.getHttpServer())
      .get('/api/tendances/yuzu')
      .expect(200);
    expect(fiche.signaux.length).toBeGreaterThan(0);
    const { rows } = await app
      .get<pg.Pool>(DB)
      .query<{ n: string }>(
        'select count(*) as n from catalogue_sillage where recue_le >= $1',
        [avant],
      );
    expect(Number(rows[0].n)).toBeGreaterThanOrEqual(6);
  });

  it('relaie courbe et santé du service ; un refus donne 404', async () => {
    const { body: courbe } = await request(app.getHttpServer())
      .get('/api/tendances/yuzu/courbe')
      .expect(200);
    expect(courbe.provenance).toBe('service');
    expect(courbe.slug).toBe('yuzu');
    const { body: sante } = await request(app.getHttpServer())
      .get('/api/donnees/sante')
      .expect(200);
    expect(sante.provenance).toBe('service');
    await request(app.getHttpServer())
      .get('/api/tendances/inconnue-data/prevision')
      .expect(404);
  });
});
