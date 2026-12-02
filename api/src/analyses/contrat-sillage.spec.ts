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

// Les réponses livrées par la Data avec le contrat v0.3.2 (ia/exemples), et les
// exemples d'erreur extraits de ia/openapi.yaml dans test/fixtures (ADR 0017)
const exemples = join(import.meta.dirname, '../../../ia/exemples');
const erreurs = join(import.meta.dirname, '../../test/fixtures/contrat-v0.3');
const lire = (f: string): unknown =>
  JSON.parse(
    readFileSync(join(f.startsWith('erreur-') ? erreurs : exemples, f), 'utf8'),
  );
const fichiers = [...readdirSync(exemples), ...readdirSync(erreurs)];
const par = (suffixe: string) => fichiers.filter((f) => f.endsWith(suffixe));

describe('contrat Data v0.3.2', () => {
  it.each(par('_analyse.json'))('%s respecte le schéma des analyses', (f) => {
    const r = reponseAnalyseSchema.safeParse(lire(f));
    expect(r.error?.issues).toBeUndefined();
  });

  it.each(fichiers.filter((f) => f.startsWith('erreur-')))(
    '%s respecte le schéma des erreurs',
    (f) => {
      expect(erreurSchema.safeParse(lire(f)).success).toBe(true);
    },
  );

  it('le catalogue respecte son schéma', () => {
    const r = catalogueSchema.safeParse(lire('tendances.json'));
    expect(r.error?.issues).toBeUndefined();
    // 30 tendances calculées, plus la fleur d'oranger « à venir »
    expect(r.data?.tendances).toHaveLength(31);
    const disponibles = r.data?.tendances.filter((t) => t.disponible) ?? [];
    expect(disponibles).toHaveLength(30);
    for (const t of disponibles)
      for (const s of ['analyse', 'fiche', 'courbe', 'prevision'])
        expect(fichiers).toContain(`${t.slug}_${s}.json`);
  });

  it.each(par('_fiche.json'))('%s respecte le schéma des fiches', (f) => {
    const r = ficheSchema.safeParse(lire(f));
    expect(r.error?.issues).toBeUndefined();
  });

  it.each([
    ['_courbe.json', courbeSchema],
    ['_prevision.json', previsionSchema],
  ] as const)('les exemples *%s respectent leur schéma', (suffixe, schema) => {
    const liste = par(suffixe);
    expect(liste.length).toBeGreaterThanOrEqual(30);
    for (const f of liste)
      expect(schema.safeParse(lire(f)).error?.issues).toBeUndefined();
  });

  it('la santé du service respecte son schéma', () => {
    expect(
      santeSchema.safeParse(lire('health.json')).error?.issues,
    ).toBeUndefined();
  });

  it('refuse une réponse où le Stratège manque de messages', () => {
    const r = lire('pistache_analyse.json') as { messages: unknown[] };
    expect(
      reponseAnalyseSchema.safeParse({ ...r, messages: r.messages.slice(0, 3) })
        .success,
    ).toBe(false);
  });
});
