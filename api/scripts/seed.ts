// Données de démonstration (ADR 0005) : npm run db:seed -w api
// Rejouable : vide les tables puis réinsère les mêmes lignes.
import { drizzle } from 'drizzle-orm/node-postgres';
import { eq, inArray, sql } from 'drizzle-orm';
import pg from 'pg';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  catalogueSillage,
  copiesDonnees,
  copiesSillage,
  suivis,
  tendances,
  utilisateurs,
} from '../src/db/schema.ts';
import { hacher } from '../src/auth/mot-de-passe.ts';

try {
  process.loadEnvFile();
} catch {
  // Pas de .env : on garde l'environnement tel quel
}

const demo = (libelle: string, valeur: string, source: string) => ({
  libelle,
  valeur,
  source,
  demo: true,
});

export const COMPTE_DEMO = {
  email: 'camille.martin@sillage.test',
  motDePasse: 'sillage-demo-2026',
};

export const TENDANCES = [
  {
    slug: 'pistache',
    origine: 'Dubaï',
    pays: ['Paris', 'Londres', 'Berlin', 'New York'],
    nom: 'Pistache',
    famille: 'gourmand',
    statut: 'en_hausse',
    dateDebut: '2023-09-01',
    description:
      'La pistache sort de la pâtisserie pour gagner les boissons, les glaces et les parfums gourmands.',
    suivie: true,
    signaux: [
      demo('Recherches Google, Europe', '+180 % en 24 mois', 'Google Trends'),
      demo('Pays en hausse', '9 pays sur 12', 'Google Trends'),
      demo('Lancements produits', '42 en 2024', 'Mintel GNPD'),
      demo('Prix de la pistache', '+35 % sur 12 mois', 'USDA'),
    ],
  },
  {
    slug: 'matcha',
    origine: 'Tokyo',
    pays: ['Los Angeles', 'Paris', 'Londres', 'Séoul'],
    nom: 'Matcha',
    famille: 'vert',
    statut: 'stable',
    dateDebut: '2019-03-01',
    description:
      'Thé vert japonais en poudre, installé dans les boissons et les desserts depuis plusieurs années.',
    suivie: true,
    signaux: [
      demo('Recherches Google, Europe', '+40 % en 5 ans', 'Google Trends'),
      demo('Pays en hausse', '11 pays sur 12', 'Google Trends'),
      demo('Lancements produits', '65 en 2024', 'Mintel GNPD'),
    ],
  },
  {
    slug: 'dalgona',
    origine: 'Séoul',
    pays: ['New York', 'Londres', 'Paris'],
    nom: 'Dalgona',
    famille: 'gourmand',
    statut: 'en_baisse',
    dateDebut: '2020-03-01',
    description:
      'Café fouetté devenu viral pendant le confinement de 2020, retombé quelques mois plus tard.',
    suivie: false,
    signaux: [
      demo(
        'Recherches Google, monde',
        'pic x40 en avril 2020',
        'Google Trends',
      ),
      demo('Durée du pic', 'moins de 3 mois', 'Google Trends'),
      demo('Lancements produits', '3 en 2020', 'Mintel GNPD'),
    ],
  },
  {
    slug: 'yuzu',
    origine: 'Tokyo',
    pays: ['Paris', 'New York', 'Londres'],
    nom: 'Yuzu',
    famille: 'fruite',
    statut: 'en_hausse',
    dateDebut: '2022-05-01',
    description:
      'Agrume japonais acidulé, de plus en plus présent dans les boissons et les parfums frais.',
    suivie: false,
    signaux: [
      demo('Recherches Google, Europe', '+65 % en 24 mois', 'Google Trends'),
      demo('Lancements produits', '18 en 2024', 'Mintel GNPD'),
      demo('Prix du yuzu', '+12 % sur 12 mois', 'Presse spécialisée'),
    ],
  },
  {
    slug: 'ube',
    origine: 'Manille',
    pays: ['Los Angeles', 'Londres'],
    nom: 'Ube',
    famille: 'gourmand',
    statut: 'emergente',
    dateDebut: '2024-02-01',
    description:
      'Igname violette des Philippines, remarquée pour sa couleur dans les desserts et les boissons.',
    suivie: false,
    signaux: [
      demo('Recherches Google, Europe', '+90 % en 12 mois', 'Google Trends'),
      demo('Pays en hausse', '4 pays sur 12', 'Google Trends'),
      demo('Lancements produits', '6 en 2024', 'Mintel GNPD'),
    ],
  },
  {
    slug: 'fleur-oranger',
    origine: 'Marrakech',
    pays: ['Paris', 'Madrid', 'Londres'],
    nom: "Fleur d'oranger",
    famille: 'floral',
    statut: 'stable',
    dateDebut: '2018-01-01',
    description:
      'Note florale méditerranéenne, classique de la pâtisserie et de la parfumerie, qui revient dans les boissons.',
    suivie: false,
    signaux: [
      demo('Recherches Google, Europe', '+8 % en 24 mois', 'Google Trends'),
      demo('Lancements produits', '22 en 2024', 'Mintel GNPD'),
      demo('Prix du néroli', '+5 % sur 12 mois', 'Presse spécialisée'),
    ],
  },
];

// Caches des réponses du service Data (ADR 0017, ADR 0019) : catalogue,
// analyses précalculées, courbes, prévisions et santé, tirés des exemples du
// contrat. Ce ne sont que des copies : les rafraîchir n'efface aucune décision.
async function rafraichirCaches(db: ReturnType<typeof drizzle>) {
  // Première copie du catalogue : le service la remplace dès qu'il répond
  const dossier = join(import.meta.dirname, '../test/fixtures/contrat-v0.3');
  const lire = (f: string) =>
    JSON.parse(readFileSync(join(dossier, f), 'utf8'));
  const { tendances: catalogue } = lire('catalogue.json') as {
    tendances: { slug: string }[];
  };
  const fiches = new Set(readdirSync(dossier));
  await db.execute(sql`TRUNCATE catalogue_sillage`);
  await db.insert(catalogueSillage).values(
    catalogue.map((resume) => ({
      slug: resume.slug,
      resume,
      fiche: fiches.has(`fiche-${resume.slug}.json`)
        ? lire(`fiche-${resume.slug}.json`)
        : null,
    })) as (typeof catalogueSillage.$inferInsert)[],
  );
  console.log(
    `Catalogue du contrat Data copié (${catalogue.length} tendances)`,
  );

  // Courbes, prévisions et santé : mêmes clés que DonneesSillageService
  type Courbe = { slug: string; periodeMois: number; dateFigee: string | null };
  const copies = [...fiches].flatMap((f) => {
    if (f.startsWith('courbe-')) {
      const c = lire(f) as Courbe;
      return [
        {
          cle: `courbe:${c.slug}:${c.periodeMois}:${c.dateFigee ?? ''}:true`,
          valeur: c,
        },
      ];
    }
    if (f.startsWith('prevision-')) {
      const p = lire(f) as { slug: string };
      return [{ cle: `prevision:${p.slug}`, valeur: p }];
    }
    return f === 'sante.json' ? [{ cle: 'sante', valeur: lire(f) }] : [];
  });
  // Cache des analyses (ADR 0019) : les 5 analyses précalculées par le service
  // Data, servies quand il ne répond pas et que ANALYSE_CACHE=actif
  const analyses = [...fiches]
    .filter((f) => f.startsWith('analyse-'))
    .map((f) => {
      const { meta, ...resultat } = lire(f) as Record<string, unknown> & {
        meta?: { tendance?: string };
      };
      return { slug: meta?.tendance ?? f.slice(8, -5), resultat };
    });
  await db.execute(sql`TRUNCATE copies_sillage`);
  await db
    .insert(copiesSillage)
    .values(analyses as (typeof copiesSillage.$inferInsert)[]);
  console.log(`Analyses précalculées du contrat copiées (${analyses.length})`);
  await db.execute(sql`TRUNCATE copies_donnees`);
  await db.insert(copiesDonnees).values(copies);
  console.log(
    `Courbes, prévisions et santé du contrat copiées (${copies.length})`,
  );
}

async function main() {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool);
  // En production (ADR 0019) : une base déjà semée garde ses analyses et décisions
  if (process.argv.includes('--si-vide')) {
    const { rows } = await pool.query(
      'select count(*)::int as n from tendances',
    );
    if ((rows[0] as { n: number }).n > 0) {
      // Nouvelle version du contrat : les caches suivent, le reste est gardé
      await rafraichirCaches(db);
      console.log('Base déjà semée : caches rafraîchis, données conservées');
      await pool.end();
      return;
    }
  }
  await db.execute(sql`TRUNCATE tendances RESTART IDENTITY CASCADE`);
  await db.insert(tendances).values(TENDANCES);
  console.log(`${TENDANCES.length} tendances de démonstration insérées`);

  await rafraichirCaches(db);

  // Compte de démonstration (ADR 0012) : valeurs de test, jamais un vrai compte
  await db
    .insert(utilisateurs)
    .values({
      nom: 'Camille Martin',
      email: COMPTE_DEMO.email,
      motDePasse: await hacher(COMPTE_DEMO.motDePasse),
      metier: 'Consumer Insights',
    })
    .onConflictDoNothing({ target: utilisateurs.email });
  const [demo] = await db
    .select({ id: utilisateurs.id })
    .from(utilisateurs)
    .where(eq(utilisateurs.email, COMPTE_DEMO.email));
  const suivies = await db
    .select({ id: tendances.id })
    .from(tendances)
    .where(inArray(tendances.slug, ['pistache', 'matcha']));
  await db
    .insert(suivis)
    .values(suivies.map((t) => ({ utilisateurId: demo.id, tendanceId: t.id })))
    .onConflictDoNothing();
  console.log(`Compte de démonstration : ${COMPTE_DEMO.email}`);
  await pool.end();
}

await main();
