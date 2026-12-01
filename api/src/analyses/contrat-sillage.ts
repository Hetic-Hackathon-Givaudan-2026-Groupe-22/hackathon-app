// Réponses du service Data Sillage, validées selon ia/openapi.yaml v0.3.0 (ADR 0017).
// Une réponse qui ne respecte pas le contrat est traitée comme une panne.
import { z } from 'zod';

const nullable = <T extends z.ZodType>(t: T) => t.nullable();

export const sourceSchema = z.object({
  titre: z.string(),
  editeur: z.string(),
  date: z.string(),
  url: nullable(z.string()),
  verifiee: z.boolean(),
});

export const messageSchema = z.object({
  tour: z.number().int().min(1),
  agent: z.enum(['Veilleur', 'Sceptique', 'Historien', 'Acheteur', 'Stratège']),
  repondA: nullable(z.number().int().min(1)),
  relation: nullable(z.enum(['objecte', 'nuance', 'repond'])),
  contenu: z.string().min(1),
  statut: z.enum(['etabli', 'conteste', 'ouvert']),
  position: z.number().int().min(0).max(100),
  sources: z.array(sourceSchema),
});

const maillonSchema = z.object({
  id: z.string(),
  nom: z.string(),
  detail: z.string(),
  source: z.string(),
  liens: z.array(z.string()).optional(),
  origine: nullable(z.string()).optional(),
});

const maillonPrixSchema = maillonSchema.extend({
  valeurDebut: nullable(z.number()),
  valeurFin: nullable(z.number()),
  unite: nullable(z.string()),
  variationPct: nullable(z.number()),
  periode: nullable(z.string()),
  demo: z.boolean(),
});

export const manquantSchema = z.object({
  champ: z.string(),
  raison: z.string(),
});

const chaineSchema = z.object({
  notes: z.array(maillonSchema),
  matieres: z.array(maillonSchema),
  prix: z.array(maillonPrixSchema),
  substituts: z
    .array(
      z.object({
        matiere: z.string(),
        substitut: z.string(),
        raison: z.string(),
        prix: nullable(z.string()),
      }),
    )
    .optional(),
  manquants: z.array(manquantSchema).optional(),
});

const verdictSchema = z.object({
  propose: z.enum(['buzz', 'durable']),
  score: z.number().int().min(0).max(100),
  fiabilite: z.enum(['faible', 'moyenne', 'elevee']),
  explicationFiabilite: z.string(),
  raisons: z
    .array(
      z.object({ texte: z.string(), messageTour: z.number().int().min(1) }),
    )
    .min(1),
  reserve: nullable(z.string()),
});

export const metaSchema = z.object({
  versionContrat: z.string(),
  tendance: z.string().optional(),
  genereLe: z.string(),
  dureeMs: z.number().int().min(0).optional(),
  source: z.enum(['calculee', 'precalculee']),
  modeles: z.record(z.string(), z.string()).optional(),
  degradations: z.array(z.string()).optional(),
});

export const reponseAnalyseSchema = z.object({
  mode: z.enum(['dummy', 'reel']),
  marche: z.string(),
  periode: z.string(),
  messages: z.array(messageSchema).min(5),
  chaine: chaineSchema,
  verdict: verdictSchema,
  meta: metaSchema.optional(),
});

export type ReponseAnalyse = z.infer<typeof reponseAnalyseSchema>;

export const erreurSchema = z.object({
  code: z.enum([
    'hors_perimetre',
    'tendance_inconnue',
    'series_insuffisantes',
    'demande_invalide',
    'modele_indisponible',
  ]),
  message: z.string(),
});

// Catalogue et fiche des tendances (écran Sillages, fiche)
const lieuSchema = z.object({
  pays: z.enum(['AE', 'FR', 'JP', 'KR', 'US']),
  nomPays: z.string(),
  ville: nullable(z.string()),
});

export const tendanceResumeSchema = z.object({
  slug: z.string(),
  disponible: z.boolean(),
  nom: z.string(),
  famille: nullable(z.enum(['gourmand', 'fruite', 'vert', 'floral'])),
  statut: nullable(
    z.enum(['a_trancher', 'signal_fort', 'signal_faible', 'eteint']),
  ),
  pourquoi: nullable(z.string()),
  origine: nullable(lieuSchema),
  destinations: z.array(lieuSchema),
  prochains: z.array(lieuSchema),
  dureeMois: nullable(z.number().int()),
  nbPays: nullable(z.number().int()),
  notes: nullable(z.array(z.string())),
  matieres: nullable(z.array(z.string())),
  score: nullable(z.number().int().min(0).max(100)),
  miseAJour: nullable(z.string()),
  demo: z.boolean(),
  manquants: z.array(manquantSchema),
});

export type TendanceResume = z.infer<typeof tendanceResumeSchema>;

export const catalogueSchema = z.object({
  tendances: z.array(tendanceResumeSchema),
  meta: metaSchema,
});

const signalSchema = z.object({
  libelle: z.string(),
  valeur: z.union([z.number(), z.string()]),
  unite: z.string(),
  pays: nullable(z.string()),
  source: sourceSchema,
  demo: z.boolean(),
});

export const ficheSchema = tendanceResumeSchema.extend({
  description: z.string(),
  signaux: z.array(signalSchema),
  meta: metaSchema,
});

export type TendanceFiche = z.infer<typeof ficheSchema>;
