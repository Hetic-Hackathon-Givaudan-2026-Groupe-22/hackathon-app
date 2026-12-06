import {
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, inArray } from 'drizzle-orm';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { sessions, suivis, tendances, utilisateurs } from '../db/schema.js';
import { COMPTE_DEMO } from './compte-demo.js';
import { DUREE_SESSION_MS } from './cookie.js';
import { hacher, verifier } from './mot-de-passe.js';

export type UtilisateurPublic = {
  id: number;
  email: string;
  nom: string;
  metier: string | null;
  division: string | null;
  region: string | null;
  langue: string;
};

// Empreinte factice : sans compte, on vérifie quand même, pour un temps de réponse égal
let empreinteFactice: Promise<string> | undefined;

const empreinte = (jeton: string) =>
  createHash('sha256').update(jeton).digest('hex');

export function publier(
  u: typeof utilisateurs.$inferSelect,
): UtilisateurPublic {
  return {
    id: u.id,
    email: u.email,
    nom: u.nom,
    metier: u.metier,
    division: u.division,
    region: u.region,
    langue: u.langue,
  };
}

@Injectable()
export class AuthService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  // US-02 : créer un compte ; un e-mail ne sert qu'une fois
  async inscrire(donnees: {
    nom: string;
    email: string;
    motDePasse: string;
  }): Promise<UtilisateurPublic> {
    const email = donnees.email.toLowerCase();
    const [existant] = await this.db
      .select({ id: utilisateurs.id })
      .from(utilisateurs)
      .where(eq(utilisateurs.email, email));
    if (existant) {
      throw new ConflictException(
        'Un compte existe déjà avec cet e-mail : connectez-vous.',
      );
    }
    const [cree] = await this.db
      .insert(utilisateurs)
      .values({
        nom: donnees.nom,
        email,
        motDePasse: await hacher(donnees.motDePasse),
      })
      .returning();
    return publier(cree);
  }

  // Ouvre une session : le jeton part dans le cookie, seule son empreinte est en base
  async ouvrirSession(utilisateurId: number): Promise<string> {
    const jeton = randomBytes(32).toString('base64url');
    await this.db.insert(sessions).values({
      id: empreinte(jeton),
      utilisateurId,
      expireLe: new Date(Date.now() + DUREE_SESSION_MS),
    });
    return jeton;
  }

  async utilisateurDeSession(
    jeton: string | undefined,
  ): Promise<UtilisateurPublic | null> {
    if (!jeton) return null;
    const [ligne] = await this.db
      .select({ u: utilisateurs })
      .from(sessions)
      .innerJoin(utilisateurs, eq(sessions.utilisateurId, utilisateurs.id))
      .where(
        and(
          eq(sessions.id, empreinte(jeton)),
          gt(sessions.expireLe, new Date()),
        ),
      );
    return ligne ? publier(ligne.u) : null;
  }

  async fermerSession(jeton: string | undefined): Promise<void> {
    if (!jeton) return;
    await this.db.delete(sessions).where(eq(sessions.id, empreinte(jeton)));
  }

  // US-03 : un seul message, que l'e-mail ou le mot de passe soit faux
  async authentifier(
    email: string,
    motDePasse: string,
  ): Promise<UtilisateurPublic> {
    const [u] = await this.db
      .select()
      .from(utilisateurs)
      .where(eq(utilisateurs.email, email.toLowerCase()));
    empreinteFactice ??= hacher('compte-inexistant');
    const ok = await verifier(
      motDePasse,
      u?.motDePasse ?? (await empreinteFactice),
    );
    if (!u || !ok) {
      throw new UnauthorizedException('E-mail ou mot de passe incorrect.');
    }
    return publier(u);
  }

  // Compte de démonstration : recréé s'il manque, pour que l'essai marche toujours
  async compteDemo(): Promise<UtilisateurPublic> {
    const lire = () =>
      this.db
        .select()
        .from(utilisateurs)
        .where(eq(utilisateurs.email, COMPTE_DEMO.email));
    const [existant] = await lire();
    if (existant) return publier(existant);
    const cree = await this.db
      .insert(utilisateurs)
      .values({
        nom: COMPTE_DEMO.nom,
        email: COMPTE_DEMO.email,
        motDePasse: await hacher(COMPTE_DEMO.motDePasse),
        metier: COMPTE_DEMO.metier,
      })
      .onConflictDoNothing({ target: utilisateurs.email })
      .returning({ id: utilisateurs.id });
    if (cree.length > 0) {
      const suivies = await this.db
        .select({ id: tendances.id })
        .from(tendances)
        .where(inArray(tendances.slug, [...COMPTE_DEMO.suivies]));
      if (suivies.length > 0)
        await this.db
          .insert(suivis)
          .values(
            suivies.map((t) => ({
              utilisateurId: cree[0].id,
              tendanceId: t.id,
            })),
          )
          .onConflictDoNothing();
    }
    const [u] = await lire();
    return publier(u);
  }
}
