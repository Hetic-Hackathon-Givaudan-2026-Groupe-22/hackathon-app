import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { listeMaquetteSchema, sansReponse } from './contrat-maquette.js';

// La livraison de la Data (ia/maquette, v0.4.0) respecte le contrat
const fichier = join(
  import.meta.dirname,
  '../../../ia/maquette/maquette_donnees_v0.4.0.json',
);
const brut: unknown = JSON.parse(readFileSync(fichier, 'utf8'));

describe('contrat maquette v0.4.0', () => {
  const liste = listeMaquetteSchema.parse(brut);

  it('les 12 tendances livrées passent le schéma', () => {
    expect(liste.versionContrat).toBe('0.4.0');
    expect(liste.tendances).toHaveLength(12);
  });

  it('le 4e critère de la règle est la prévision, toujours calculé', () => {
    for (const t of liste.tendances)
      expect(t.regle.criteres[3].libelle).toMatch(/^Prévision/);
  });

  it('aucun prochain marché inventé', () => {
    for (const t of liste.tendances)
      expect(t.diffusion.prochainMarche).toBeNull();
  });

  it('la réponse attendue du test à l’aveugle n’est jamais renvoyée', () => {
    const affichee = sansReponse(liste.tendances[0]);
    expect(affichee).not.toHaveProperty('reponseAttendue');
    expect(affichee.slug).toBe(liste.tendances[0].slug);
  });

  it('une réponse hors contrat est refusée', () => {
    const t = structuredClone(liste.tendances[0]) as Record<string, unknown>;
    delete t.regle;
    expect(
      listeMaquetteSchema.safeParse({ ...liste, tendances: [t] }).success,
    ).toBe(false);
  });
});
