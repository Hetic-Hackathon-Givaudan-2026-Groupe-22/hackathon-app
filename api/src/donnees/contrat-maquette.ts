// Contrat maquette ↔ données réelles v0.4.0 (ia/maquette/openapi_maquette_v0.4.0.yaml) :
// les chiffres des écrans Tendances, Analyse, Traduction olfactive et Verdict
// pour les 12 tendances que la Data calcule. Une réponse hors contrat est une panne.
import { z } from 'zod';

const pays = z.enum(['AE', 'FR', 'JP', 'KR', 'US']);
const nombre = z.number().nullable();

const sourceSchema = z.object({
  titre: z.string(),
  editeur: z.string(),
  url: z.string(),
  date: z.string(),
});

const lieuSchema = z.object({ pays, nomPays: z.string() });

const pointSchema = z.object({
  mois: z.string().regex(/^\d{4}-\d{2}$/),
  indice: nombre,
});

const decisionPrevision = z
  .enum([
    'ABSTENTION_QUALITE',
    'MAINTIEN_RELATIF_PROBABLE_6M',
    'REVUE_INCERTITUDE',
    'REVUE_M2_NON_VALIDEE',
    'RISQUE_ESSOUFFLEMENT_A_VERIFIER',
  ])
  .nullable();

export const tendanceMaquetteSchema = z.object({
  slug: z.string(),
  nom: z.string(),
  famille: z.enum(['gourmand', 'fruite', 'vert', 'floral']).nullable(),
  statut: z.enum(['a_trancher', 'eteint', 'signal_faible', 'signal_fort']),
  pourquoi: z.string(),
  miseAJour: z.string(),
  diffusion: z.object({
    origine: lieuSchema.nullable(),
    destinations: z.array(lieuSchema),
    dureeMois: z.number().int().nullable(),
    nbPays: z.number().int().nullable(),
    prochainMarche: z.null(),
    source: sourceSchema,
  }),
  recherches: z.object({
    indiceActuel: nombre,
    variation1mPct: nombre,
    variation3mPct: nombre,
    variation6mPct: nombre,
    methode: z.string(),
    parPays: z.array(
      z.object({
        pays,
        indice: z.number(),
        variation1mPct: nombre,
        variation3mPct: nombre,
        variation6mPct: nombre,
        stade: z
          .enum([
            'emergence',
            'croissance',
            'plateau',
            'repli',
            'faible_attention',
          ])
          .nullable(),
        depuis: z.string().nullable(),
      }),
    ),
    serieMensuelle: z.array(pointSchema),
    source: sourceSchema,
  }),
  previsionM3: z.object({
    variation6mPct: nombre,
    decisionMajoritaire: decisionPrevision,
    nbPaysMaintien: z.number().int(),
    nbPays: z.number().int(),
    parPays: z.array(
      z.object({
        pays,
        mPlus1: pointSchema,
        mPlus3: pointSchema,
        mPlus6: pointSchema,
        decision: decisionPrevision,
      }),
    ),
    avertissement: z.string(),
    source: sourceSchema,
  }),
  m1: z.object({
    alertes: z.number().int(),
    paysAvecAlerte: z.number().int(),
    derniereAlerte: z.string().nullable(),
    source: sourceSchema,
  }),
  m2: z.object({
    score: z.number().int().min(0).max(100),
    classification: z.string().nullable(),
    statut: z.enum(['exploitable_sous_reserve', 'revue_demandee']),
    calibre: z.literal(false),
    source: sourceSchema,
  }),
  prix: z.object({
    matieres: z.array(
      z.object({
        nom: z.string(),
        origine: z.string(),
        valeurDebut: z.number(),
        valeurFin: z.number(),
        unite: z.string(),
        variationPct: z.number(),
        periode: z.string(),
        serieFred: z.string(),
        source: sourceSchema,
      }),
    ),
    risque: z.enum(['faible', 'moyen', 'eleve']).nullable(),
    serie: z
      .array(
        z.object({
          date: z.string(),
          valeur: z.number(),
          matiere: z.string(),
          unite: z.string(),
          serie: z.string(),
        }),
      )
      .nullable(),
    avertissement: z.string(),
  }),
  sources: z.object({
    nombreIndependantes: z.number().int(),
    liste: z.array(z.string()),
    sourceUnique: z.boolean(),
    fiabilite: z.enum(['faible', 'moyenne', 'elevee']),
    explication: z.string(),
  }),
  regle: z.object({
    criteres: z
      .array(
        z.object({ libelle: z.string(), ok: z.boolean(), valeur: z.string() }),
      )
      .length(4),
    nbCriteres: z.number().int(),
    conclusion: z.enum(['suivre', 'surveiller', 'ne_pas_suivre']),
    rappel: z.string(),
  }),
  // La réponse attendue du test à l'aveugle : vérifiée, jamais renvoyée au front
  reponseAttendue: z.object({
    decision: z.enum(['suivre', 'surveiller', 'ne_pas_suivre']),
    piege: z.boolean(),
    valide: z.boolean(),
  }),
  manquants: z.array(z.object({ champ: z.string(), raison: z.string() })),
});

export const listeMaquetteSchema = z.object({
  versionContrat: z.string(),
  miseAJour: z.string(),
  tendances: z.array(tendanceMaquetteSchema),
});

export type TendanceMaquette = z.infer<typeof tendanceMaquetteSchema>;
export type ListeMaquette = z.infer<typeof listeMaquetteSchema>;

// Ce que reçoit le front : tout, sauf la réponse attendue du test à l'aveugle
export type TendanceMaquetteAffichee = Omit<
  TendanceMaquette,
  'reponseAttendue'
>;

export function sansReponse(t: TendanceMaquette): TendanceMaquetteAffichee {
  return Object.fromEntries(
    Object.entries(t).filter(([cle]) => cle !== 'reponseAttendue'),
  ) as TendanceMaquetteAffichee;
}
