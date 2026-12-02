import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import { AnalysesService } from '../analyses/analyses.service.js';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { alertes, planEquipes } from '../db/schema.js';
import {
  construireEquipe,
  construirePerso,
  type Contexte,
  EQUIPES_PAR_DEFAUT,
  MODELES,
} from './equipes.js';

type Ligne = {
  equipe: string;
  ordre: number;
  nom: string | null;
  destinataire: string | null;
};

@Injectable()
export class PlanService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly analyses: AnalysesService,
  ) {}

  // Le plan n'existe qu'après un verdict validé ou modifié (US-27)
  private async contexte(id: number): Promise<Contexte & { score: number }> {
    const a = await this.analyses.obtenir(id);
    const v = 'verdict' in a ? a.verdict : null;
    if (!v || v.statut === 'propose' || !v.decideLe) {
      throw new ConflictException(
        "Validez d'abord le verdict pour ouvrir le plan d'action.",
      );
    }
    return {
      tendance: a.perimetre.tendance.nom,
      verdict: (v.statut === 'modifie' && v.final ? v.final : v.propose) as
        'buzz' | 'durable',
      matiere:
        ('chaine' in a ? a.chaine.matieres[0]?.nom : undefined) ??
        a.perimetre.tendance.nom,
      substitut:
        ('chaine' in a ? a.chaine.substituts?.[0]?.substitut : undefined) ??
        null,
      decideLe: new Date(v.decideLe),
      score: v.score,
    };
  }

  // Les pôles enregistrés pour l'analyse ; sans ligne, les pôles par défaut.
  // Un pôle retiré garde sa ligne (ordre -1) : il est de nouveau proposé.
  private async lignes(id: number): Promise<Ligne[]> {
    const lignes = await this.db
      .select({
        equipe: planEquipes.equipe,
        ordre: planEquipes.ordre,
        nom: planEquipes.nom,
        destinataire: planEquipes.destinataire,
      })
      .from(planEquipes)
      .where(eq(planEquipes.analyseId, id))
      .orderBy(asc(planEquipes.ordre));
    return lignes.length
      ? lignes
      : EQUIPES_PAR_DEFAUT.map((equipe, ordre) => ({
          equipe,
          ordre,
          nom: null,
          destinataire: null,
        }));
  }

  private async ecrire(id: number, lignes: Ligne[]) {
    let ordre = 0;
    const valeurs = lignes.map((l) => ({
      analyseId: id,
      equipe: l.equipe,
      ordre: l.ordre < 0 ? -1 : ordre++,
      nom: l.nom,
      destinataire: l.destinataire,
    }));
    await this.db.transaction(async (tx) => {
      await tx.delete(planEquipes).where(eq(planEquipes.analyseId, id));
      if (valeurs.length) await tx.insert(planEquipes).values(valeurs);
    });
  }

  // US-27 : les actions regroupées par équipe
  async obtenir(id: number) {
    const c = await this.contexte(id);
    const lignes = await this.lignes(id);
    const actives = lignes.filter((l) => l.ordre >= 0);
    const cles = actives.map((l) => l.equipe);
    return {
      tendance: c.tendance,
      verdict: c.verdict,
      score: c.score,
      decideLe: c.decideLe.toISOString(),
      equipes: actives
        .map((l) =>
          l.nom
            ? construirePerso(l.equipe, l.nom, l.destinataire ?? l.nom, c)
            : construireEquipe(l.equipe, c),
        )
        .filter((e) => e !== null),
      // Pôles prédéfinis absents, puis pôles créés puis retirés (US-72)
      disponibles: [
        ...MODELES.filter((m) => !cles.includes(m.cle)).map((m) => ({
          cle: m.cle,
          nom: m.nom,
          destinataire: m.destinataire,
        })),
        ...lignes
          .filter((l) => l.ordre < 0 && l.nom)
          .map((l) => ({
            cle: l.equipe,
            nom: l.nom!,
            destinataire: l.destinataire ?? l.nom!,
          })),
      ],
    };
  }

  // US-28 : ajouter un pôle prédéfini ou en reprendre un retiré ; un pôle
  // déjà présent n'est pas ajouté deux fois
  async ajouterEquipe(id: number, equipe: string) {
    await this.contexte(id);
    const lignes = await this.lignes(id);
    const l = lignes.find((x) => x.equipe === equipe);
    if (!l && !MODELES.some((m) => m.cle === equipe)) {
      throw new BadRequestException('Équipe inconnue');
    }
    if (l && l.ordre >= 0) {
      throw new ConflictException('Cette équipe est déjà dans le plan.');
    }
    await this.ecrire(
      id,
      [
        ...lignes.filter((x) => x.equipe !== equipe),
        l
          ? { ...l, ordre: Number.MAX_SAFE_INTEGER }
          : {
              equipe,
              ordre: Number.MAX_SAFE_INTEGER,
              nom: null,
              destinataire: null,
            },
      ].sort((a, b) =>
        a.ordre < 0 ? 1 : b.ordre < 0 ? -1 : a.ordre - b.ordre,
      ),
    );
    return this.obtenir(id);
  }

  // US-72 : créer un pôle avec son nom et son destinataire
  async creerEquipe(id: number, nom: string, destinataire: string | undefined) {
    await this.contexte(id);
    const lignes = await this.lignes(id);
    let n = 1;
    while (lignes.some((l) => l.equipe === `perso${n}`)) n++;
    await this.ecrire(id, [
      ...lignes.filter((l) => l.ordre >= 0),
      {
        equipe: `perso${n}`,
        ordre: Number.MAX_SAFE_INTEGER,
        nom,
        destinataire: destinataire || nom,
      },
      ...lignes.filter((l) => l.ordre < 0),
    ]);
    return this.obtenir(id);
  }

  // US-72 : retirer un pôle ; il redevient disponible dans « Ajouter un pôle »
  async retirerEquipe(id: number, equipe: string) {
    await this.contexte(id);
    const lignes = await this.lignes(id);
    if (!lignes.some((l) => l.equipe === equipe && l.ordre >= 0)) {
      throw new NotFoundException("Ce pôle n'est pas dans le plan.");
    }
    await this.ecrire(
      id,
      lignes.map((l) => (l.equipe === equipe ? { ...l, ordre: -1 } : l)),
    );
    return this.obtenir(id);
  }

  // US-29 : l'alerte n'est jamais envoyée pour de vrai ; elle est enregistrée (ADR 0015)
  async envoyerAlerte(
    id: number,
    envoi: {
      canal: 'email' | 'teams' | 'slack';
      destinataires: string[];
      lien: string;
    },
    envoyeePar: string,
  ) {
    const c = await this.contexte(id);
    const verdict = c.verdict === 'durable' ? 'Durable' : 'Buzz';
    const contenu = `Sillage · ${c.tendance} : ${verdict}, score ${c.score}/100. Analyse : ${envoi.lien}`;
    const destinataires = [...new Set(envoi.destinataires)];
    const [a] = await this.db
      .insert(alertes)
      .values({
        analyseId: id,
        canal: envoi.canal,
        destinataires,
        contenu,
        envoyeePar,
      })
      .returning();
    return {
      canal: a.canal,
      nombre: destinataires.length,
      contenu: a.contenu,
      envoyeeLe: a.envoyeeLe.toISOString(),
      simule: true,
    };
  }
}
