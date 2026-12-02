import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { asc, desc, eq, inArray, isNotNull } from 'drizzle-orm';
import { DRIZZLE, type Database } from '../database/database.module.js';
import {
  analyses,
  messages,
  sources,
  tendances,
  verdicts,
} from '../db/schema.js';
import {
  ANALYSE_PROVIDER,
  type AnalyseProvider,
  type DemandeAnalyse,
  type Resolution,
} from './analyse-provider.js';
import { statutsAgents } from './agents.js';
import { courbeSimulee } from './courbe.js';

function msDepuisEnv(nom: string, defaut: number): number {
  const brut = process.env[nom];
  const v = Number(brut);
  return brut !== undefined && brut !== '' && Number.isFinite(v) && v >= 0
    ? v
    : defaut;
}

// Durée de révélation d'une analyse ; ANALYSE_DUREE_MS=0 dans les tests
export function dureeAnalyseMs(): number {
  return msDepuisEnv('ANALYSE_DUREE_MS', 15_000);
}

// Attente maximale de POST /api/analyses avant de rendre l'identifiant
export function attenteLancementMs(): number {
  return msDepuisEnv('ANALYSE_ATTENTE_MS', 3_000);
}

// Au-delà, une analyse encore en attente est résolue hors ligne : le délai du
// service Data (60 s) plus une marge
export function delaiAbandonMs(): number {
  return msDepuisEnv('ANALYSE_ABANDON_MS', 90_000);
}

const attendre = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

@Injectable()
export class AnalysesService {
  private readonly log = new Logger(AnalysesService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(ANALYSE_PROVIDER) private readonly provider: AnalyseProvider,
  ) {}

  // Lance l'analyse d'une tendance (US-14) : l'analyse est créée en attente,
  // le service Data est appelé en arrière-plan (ADR 0017), puis le résultat est
  // révélé au fil du temps écoulé (ADR 0007). Rend l'identifiant dès que le
  // résultat est là, ou après le délai d'attente : le front suit l'avancement.
  async lancer(
    slug: string,
    parametres: { periodeMois?: 6 | 12 | 24; comparer?: string[] } = {},
  ): Promise<{ id: number }> {
    const [tendance] = await this.db
      .select()
      .from(tendances)
      .where(eq(tendances.slug, slug));
    if (!tendance) throw new NotFoundException('Tendance introuvable');
    const periodeMois = parametres.periodeMois ?? 24;
    const comparaisons = [...new Set(parametres.comparer ?? [])].filter(
      (c) => c !== slug,
    );
    if (comparaisons.length) {
      const trouvees = await this.db
        .select({ slug: tendances.slug })
        .from(tendances)
        .where(inArray(tendances.slug, comparaisons));
      if (trouvees.length !== comparaisons.length) {
        throw new NotFoundException('Tendance à comparer introuvable');
      }
    }

    const [analyse] = await this.db
      .insert(analyses)
      .values({
        tendanceId: tendance.id,
        marche: '',
        periode: `${periodeMois} derniers mois`,
        periodeMois,
        comparaisons,
        mode: 'dummy',
        dureeMs: dureeAnalyseMs(),
        chaine: { notes: [], matieres: [], prix: [] },
        etat: 'en_attente',
      })
      .returning({ id: analyses.id });

    const demande = { tendance, periodeMois, comparer: comparaisons };
    const remplissage = this.provider
      .analyser(demande)
      .then((r) => this.enregistrer(analyse.id, r))
      .catch((e: unknown) => this.secourir(analyse.id, demande, e));
    await Promise.race([remplissage, attendre(attenteLancementMs())]);
    return { id: analyse.id };
  }

  // Une panne imprévue (base, bug) ne laisse pas l'analyse en attente : repli hors ligne
  private async secourir(id: number, demande: DemandeAnalyse, e: unknown) {
    this.log.error(`Analyse ${id} : ${(e as Error).message}`);
    try {
      await this.enregistrer(id, await this.provider.horsLigne(demande));
    } catch (e2) {
      this.log.error(`Analyse ${id}, repli : ${(e2 as Error).message}`);
    }
  }

  // Écrit le résultat d'une analyse encore en attente ; une seule fois
  private async enregistrer(id: number, r: Resolution): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [ligne] = await tx
        .select({ etat: analyses.etat })
        .from(analyses)
        .where(eq(analyses.id, id))
        .for('update');
      if (ligne?.etat !== 'en_attente') return;

      if (r.etat === 'echec') {
        await tx
          .update(analyses)
          .set({ etat: 'echec', erreur: r.message })
          .where(eq(analyses.id, id));
        return;
      }
      const { resultat } = r;
      for (const m of resultat.messages) {
        const [msg] = await tx
          .insert(messages)
          .values({
            analyseId: id,
            tour: m.tour,
            agent: m.agent,
            repondA: m.repondA,
            relation: m.relation,
            contenu: m.contenu,
            statut: m.statut,
            position: m.position,
          })
          .returning({ id: messages.id });
        if (m.sources.length) {
          await tx
            .insert(sources)
            .values(m.sources.map((s) => ({ ...s, messageId: msg.id })));
        }
      }
      await tx.insert(verdicts).values({ analyseId: id, ...resultat.verdict });
      await tx
        .update(analyses)
        .set({
          etat: 'recue',
          provenance: r.provenance,
          mode: resultat.mode,
          marche: resultat.marche,
          chaine: resultat.chaine,
        })
        .where(eq(analyses.id, id));
    });
  }

  // État de l'analyse, interrogé chaque seconde par le front (ADR 0007)
  async obtenir(id: number) {
    await this.resoudreSiEnRetard(id);
    return this.lire(id);
  }

  // Analyse restée en attente au-delà du délai du service (API redémarrée
  // pendant l'appel) : résolue hors ligne plutôt qu'interrogée sans fin
  private async resoudreSiEnRetard(id: number) {
    const [a] = await this.db
      .select()
      .from(analyses)
      .where(eq(analyses.id, id));
    if (
      !a ||
      a.etat !== 'en_attente' ||
      Date.now() - a.demarreeLe.getTime() <= delaiAbandonMs()
    )
      return;
    const [tendance] = await this.db
      .select()
      .from(tendances)
      .where(eq(tendances.id, a.tendanceId));
    const demande: DemandeAnalyse = {
      tendance,
      periodeMois: a.periodeMois as DemandeAnalyse['periodeMois'],
      comparer: a.comparaisons,
    };
    await this.enregistrer(id, await this.provider.horsLigne(demande));
  }

  private async lire(id: number) {
    const [ligne] = await this.db
      .select({ analyse: analyses, tendance: tendances })
      .from(analyses)
      .innerJoin(tendances, eq(analyses.tendanceId, tendances.id))
      .where(eq(analyses.id, id));
    if (!ligne) throw new NotFoundException('Analyse introuvable');
    const { analyse, tendance } = ligne;

    const ecouleMs = Math.max(0, Date.now() - analyse.demarreeLe.getTime());
    const recue = analyse.etat === 'recue';
    const terminee = recue && ecouleMs >= analyse.dureeMs;
    // En attente du service : les agents travaillent, aucun n'a fini
    const dureeAgents = recue ? analyse.dureeMs : Math.max(analyse.dureeMs, 1);
    const ecouleAgents = recue
      ? ecouleMs
      : Math.min(ecouleMs, dureeAgents * 0.9);
    // Tant que le service n'a pas répondu, ni mode ni marché : rien n'est encore connu
    const base = {
      id: analyse.id,
      mode: recue ? analyse.mode : null,
      provenance: recue ? analyse.provenance : null,
      perimetre: {
        tendance: { slug: tendance.slug, nom: tendance.nom },
        marche: recue ? analyse.marche : null,
        periode: analyse.periode,
      },
      demarreeLe: analyse.demarreeLe.toISOString(),
      parametres: {
        periodeMois: analyse.periodeMois,
        comparaisons: analyse.comparaisons,
      },
      dureeMs: analyse.dureeMs,
      ecouleMs: Math.min(ecouleMs, analyse.dureeMs),
      statut:
        analyse.etat === 'echec'
          ? ('echec' as const)
          : terminee
            ? ('terminee' as const)
            : ('en_cours' as const),
      agents: statutsAgents(ecouleAgents, dureeAgents),
      // Refus du service Data (tendance inconnue, données insuffisantes)
      erreur: analyse.erreur,
    };
    if (!terminee) return base;

    const msgs = await this.db
      .select()
      .from(messages)
      .where(eq(messages.analyseId, id))
      .orderBy(asc(messages.tour));
    const srcs = msgs.length
      ? await this.db
          .select()
          .from(sources)
          .where(
            inArray(
              sources.messageId,
              msgs.map((m) => m.id),
            ),
          )
          .orderBy(asc(sources.id))
      : [];
    const [verdict] = await this.db
      .select()
      .from(verdicts)
      .where(eq(verdicts.analyseId, id));

    return {
      ...base,
      messages: msgs.map((m) => ({
        tour: m.tour,
        agent: m.agent,
        repondA: m.repondA,
        relation: m.relation,
        contenu: m.contenu,
        statut: m.statut,
        position: m.position,
        sources: srcs
          .filter((s) => s.messageId === m.id)
          .map(({ titre, editeur, date, url, verifiee }) => ({
            titre,
            editeur,
            date,
            url,
            verifiee,
          })),
      })),
      chaine: analyse.chaine,
      verdict: {
        propose: verdict.propose,
        score: verdict.score,
        fiabilite: verdict.fiabilite,
        explicationFiabilite: verdict.explicationFiabilite,
        raisons: verdict.raisons,
        reserve: verdict.reserve,
        statut: verdict.statut,
        final: verdict.final,
        decision: verdict.decision,
        justification: verdict.justification,
        decidePar: verdict.decidePar,
        decideLe: verdict.decideLe?.toISOString() ?? null,
      },
    };
  }

  // Un verdict ne se décide qu'une fois l'analyse terminée, et une seule fois
  private async verdictADecider(id: number) {
    const analyse = await this.lire(id);
    if (analyse.statut !== 'terminee' || !('verdict' in analyse)) {
      throw new ConflictException(
        'Analyse en cours : verdict pas encore proposé',
      );
    }
    if (analyse.verdict.statut !== 'propose') {
      throw new ConflictException('Verdict déjà décidé');
    }
    return analyse.verdict;
  }

  // US-25 : Camille valide le verdict proposé ; il passe au statut « Validé », daté et signé
  async valider(id: number, decidePar: string, decideParId?: number) {
    await this.verdictADecider(id);
    await this.db
      .update(verdicts)
      .set({
        statut: 'valide',
        decidePar,
        decideParId,
        decideLe: new Date(),
      })
      .where(eq(verdicts.analyseId, id));
    return this.obtenir(id);
  }

  // US-26 : Camille remplace le verdict proposé, justification obligatoire ;
  // le verdict de Sillage reste enregistré à côté du sien
  async modifier(
    id: number,
    choix: { verdict: 'buzz' | 'durable'; justification: string },
    decidePar: string,
    decideParId?: number,
  ) {
    const propose = await this.verdictADecider(id);
    if (choix.verdict === propose.propose) {
      throw new BadRequestException(
        'Choisissez un verdict différent de celui proposé, ou validez-le',
      );
    }
    await this.db
      .update(verdicts)
      .set({
        statut: 'modifie',
        final: choix.verdict,
        justification: choix.justification,
        decidePar,
        decideParId,
        decideLe: new Date(),
      })
      .where(eq(verdicts.analyseId, id));
    return this.obtenir(id);
  }

  // US-70 : la décision de la maquette finale. Le contrat Data ne propose que
  // buzz (Ne pas suivre) ou durable (Suivre) ; « Surveiller » n'est jamais
  // proposé. Une tendance surveillée peut ensuite passer à « Suivre ».
  async decider(
    id: number,
    choix: {
      decision: 'suivre' | 'surveiller' | 'ignorer';
      justification?: string;
    },
    decidePar: string,
    decideParId?: number,
  ) {
    const analyse = await this.lire(id);
    if (analyse.statut !== 'terminee' || !('verdict' in analyse)) {
      throw new ConflictException(
        'Analyse en cours : verdict pas encore proposé',
      );
    }
    const v = analyse.verdict;
    const passeASuivre =
      v.decision === 'surveiller' && choix.decision === 'suivre';
    if (v.statut !== 'propose' && !passeASuivre) {
      throw new ConflictException('Verdict déjà décidé');
    }
    const proposee = v.propose === 'durable' ? 'suivre' : 'ignorer';
    await this.db
      .update(verdicts)
      .set({
        statut: choix.decision === proposee ? 'valide' : 'modifie',
        decision: choix.decision,
        final:
          choix.decision === 'suivre'
            ? 'durable'
            : choix.decision === 'ignorer'
              ? 'buzz'
              : null,
        justification:
          choix.justification ||
          (passeASuivre ? 'Passée de « Surveiller » à « Suivre ».' : null),
        decidePar,
        decideParId,
        decideLe: new Date(),
      })
      .where(eq(verdicts.analyseId, id));
    return this.obtenir(id);
  }

  // US-22 : toutes les analyses d'une tendance, la plus récente d'abord ;
  // rejouer en crée une nouvelle, l'ancienne n'est jamais écrasée
  async historique(slug: string) {
    const lignes = await this.db
      .select({
        id: analyses.id,
        demarreeLe: analyses.demarreeLe,
        periodeMois: analyses.periodeMois,
        comparaisons: analyses.comparaisons,
      })
      .from(analyses)
      .innerJoin(tendances, eq(analyses.tendanceId, tendances.id))
      .where(eq(tendances.slug, slug))
      .orderBy(desc(analyses.demarreeLe), desc(analyses.id));
    return lignes.map((l) => ({
      ...l,
      demarreeLe: l.demarreeLe.toISOString(),
    }));
  }

  // US-22 : la courbe simulée de la tendance et de ses comparaisons
  async courbes(slugs: string[], mois: number) {
    const lignes = await this.db
      .select({
        slug: tendances.slug,
        nom: tendances.nom,
        statut: tendances.statut,
      })
      .from(tendances)
      .where(inArray(tendances.slug, slugs));
    return slugs
      .map((s) => lignes.find((l) => l.slug === s))
      .filter((l) => l !== undefined)
      .map((l) => ({
        slug: l.slug,
        nom: l.nom,
        points: courbeSimulee(l.slug, l.statut, mois),
      }));
  }

  // US-30 : les décisions d'une personne, de la plus récente à la plus ancienne ;
  // sans personne, celles de toute l'équipe (US-58)
  async decisions(decideParId?: number) {
    const lignes = await this.db
      .select({
        analyseId: analyses.id,
        slug: tendances.slug,
        nom: tendances.nom,
        propose: verdicts.propose,
        final: verdicts.final,
        decision: verdicts.decision,
        statut: verdicts.statut,
        score: verdicts.score,
        justification: verdicts.justification,
        decidePar: verdicts.decidePar,
        decideLe: verdicts.decideLe,
      })
      .from(verdicts)
      .innerJoin(analyses, eq(verdicts.analyseId, analyses.id))
      .innerJoin(tendances, eq(analyses.tendanceId, tendances.id))
      .where(
        decideParId === undefined
          ? isNotNull(verdicts.decideLe)
          : eq(verdicts.decideParId, decideParId),
      )
      .orderBy(desc(verdicts.decideLe), desc(verdicts.id));
    return lignes.map((l) => ({
      analyseId: l.analyseId,
      tendance: { slug: l.slug, nom: l.nom },
      propose: l.propose,
      retenu: l.statut === 'modifie' && l.final ? l.final : l.propose,
      decision: l.decision,
      statut: l.statut,
      score: l.score,
      justification: l.justification,
      decidePar: l.decidePar,
      decideLe: l.decideLe?.toISOString() ?? null,
    }));
  }
}
