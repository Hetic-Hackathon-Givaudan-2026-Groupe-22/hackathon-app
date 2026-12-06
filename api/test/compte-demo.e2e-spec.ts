import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { COMPTE_DEMO } from '../src/auth/compte-demo.js';
import { demarrerApi } from './setup.js';

// Essai sans inscription : le compte de démonstration en un clic
describe('Compte de démonstration (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await demarrerApi();
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /api/auth/demo ouvre une session sur le compte de démonstration', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/demo')
      .expect(200);
    expect(res.body.email).toBe(COMPTE_DEMO.email);
    expect(String(res.headers['set-cookie'])).toContain('HttpOnly');
    const moi = await request(app.getHttpServer())
      .get('/api/auth/moi')
      .set('Cookie', res.headers['set-cookie'])
      .expect(200);
    expect(moi.body.email).toBe(COMPTE_DEMO.email);
  });

  it('ses identifiants publics marchent aussi à la connexion', async () => {
    await request(app.getHttpServer()).post('/api/auth/demo').expect(200);
    await request(app.getHttpServer())
      .post('/api/auth/connexion')
      .send({ email: COMPTE_DEMO.email, motDePasse: COMPTE_DEMO.motDePasse })
      .expect(200);
  });

  it('son mot de passe ne peut pas être changé', async () => {
    const res = await request(app.getHttpServer()).post('/api/auth/demo');
    await request(app.getHttpServer())
      .put('/api/moi/mot-de-passe')
      .set('Cookie', res.headers['set-cookie'])
      .send({
        ancien: COMPTE_DEMO.motDePasse,
        nouveau: 'un-autre-mot-de-passe',
        confirmation: 'un-autre-mot-de-passe',
      })
      .expect(403);
  });
});
