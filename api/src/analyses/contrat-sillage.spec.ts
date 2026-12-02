import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  catalogueSchema,
  courbeSchema,
  erreurSchema,
  ficheSchema,
  previsionSchema,
  reponseAnalyseSchema,
  santeSchema,
} from './contrat-sillage.js';

// Les exemples de ia/openapi.yaml v0.3.0, extraits dans test/fixtures (ADR 0017)
const dossier = join(import.meta.dirname, '../../test/fixtures/contrat-v0.3');
const lire = (f: string): unknown =>
  JSON.parse(readFileSync(join(dossier, f), 'utf8'));
const fichiers = readdirSync(dossier);

describe('contrat Data v0.3.0', () => {
  it.each(fichiers.filter((f) => f.startsWith('analyse-')))(
    '%s respecte le schéma des analyses',
    (f) => {
      const r = reponseAnalyseSchema.safeParse(lire(f));
      expect(r.error?.issues).toBeUndefined();
    },
  );

  it.each(fichiers.filter((f) => f.startsWith('erreur-')))(
    '%s respecte le schéma des erreurs',
    (f) => {
      expect(erreurSchema.safeParse(lire(f)).success).toBe(true);
    },
  );

  it('le catalogue respecte son schéma', () => {
    const r = catalogueSchema.safeParse(lire('catalogue.json'));
    expect(r.error?.issues).toBeUndefined();
    expect(r.data?.tendances).toHaveLength(6);
  });

  it.each(fichiers.filter((f) => f.startsWith('fiche-')))(
    '%s respecte le schéma des fiches',
    (f) => {
      const r = ficheSchema.safeParse(lire(f));
      expect(r.error?.issues).toBeUndefined();
    },
  );

  it.each([
    ['courbe-', courbeSchema],
    ['prevision-', previsionSchema],
  ] as const)('les exemples %s* respectent leur schéma', (prefixe, schema) => {
    const exemples = fichiers.filter((f) => f.startsWith(prefixe));
    expect(exemples.length).toBeGreaterThanOrEqual(5);
    for (const f of exemples)
      expect(schema.safeParse(lire(f)).error?.issues).toBeUndefined();
  });

  it('la santé du service respecte son schéma', () => {
    expect(
      santeSchema.safeParse(lire('sante.json')).error?.issues,
    ).toBeUndefined();
  });

  it('refuse une réponse où le Stratège manque de messages', () => {
    const r = lire('analyse-pistache.json') as { messages: unknown[] };
    expect(
      reponseAnalyseSchema.safeParse({ ...r, messages: r.messages.slice(0, 3) })
        .success,
    ).toBe(false);
  });
});
