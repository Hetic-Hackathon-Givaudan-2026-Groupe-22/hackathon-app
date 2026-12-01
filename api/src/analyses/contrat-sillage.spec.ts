import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { erreurSchema, reponseAnalyseSchema } from './contrat-sillage.js';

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

  it('refuse une réponse où le Stratège manque de messages', () => {
    const r = lire('analyse-pistache.json') as { messages: unknown[] };
    expect(
      reponseAnalyseSchema.safeParse({ ...r, messages: r.messages.slice(0, 3) })
        .success,
    ).toBe(false);
  });
});
