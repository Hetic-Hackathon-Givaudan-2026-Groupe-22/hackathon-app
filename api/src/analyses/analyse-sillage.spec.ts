import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Database } from '../database/database.module.js';
import type { DemandeAnalyse, Resolution } from './analyse-provider.js';
import {
  AnalyseSillage,
  clientDepuisEnv,
  demandeParDefaut,
} from './analyse-sillage.js';
import { AnalyseSimulee } from './analyse-simulee.js';
import { ClientSillage } from './client-sillage.js';

// Réponses de la Data (ia/exemples) et exemples d'erreur du contrat (fixtures)
const exemple = (f: string): unknown =>
  JSON.parse(
    readFileSync(
      f.startsWith('erreur-')
        ? join(import.meta.dirname, '../../test/fixtures/contrat-v0.3', f)
        : join(import.meta.dirname, '../../../ia/exemples', f),
      'utf8',
    ),
  );

const demande = (o: Partial<DemandeAnalyse> = {}): DemandeAnalyse => ({
  tendance: {
    slug: 'pistache',
    nom: 'Pistache',
    famille: 'gourmand',
    signaux: [],
  },
  periodeMois: 24,
  comparer: [],
  ...o,
});

// Réponses HTTP enchaînées : une par appel, dans l'ordre
function faux(...reponses: (Response | Error)[]) {
  const appels: string[] = [];
  const f = vi.fn((url: string, init?: RequestInit) => {
    appels.push(`${init?.method ?? 'GET'} ${url}`);
    const r = reponses.shift();
    return r instanceof Error ? Promise.reject(r) : Promise.resolve(r!);
  });
  return { f: f as unknown as typeof fetch, appels };
}
const json = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status });

// Base minimale : la table des copies, en mémoire
function base(copie?: unknown) {
  const ecrites: unknown[] = [];
  const db = {
    select: () => ({
      from: () => ({
        where: () => Promise.resolve(copie ? [{ resultat: copie }] : []),
      }),
    }),
    insert: () => ({
      values: (v: unknown) => ({
        onConflictDoUpdate: () => {
          ecrites.push(v);
          return Promise.resolve();
        },
      }),
    }),
  } as unknown as Database;
  return { db, ecrites };
}

const source = (f: typeof fetch, copie?: unknown) => {
  const b = base(copie);
  const client = new ClientSillage({
    base: 'http://data',
    delaiMs: 1000,
    fetch: f,
  });
  return { s: new AnalyseSillage(b.db, client, new AnalyseSimulee()), ...b };
};

const provenance = (r: Resolution) =>
  r.etat === 'recue' ? r.provenance : r.etat;

describe('clientDepuisEnv', () => {
  it('sans DATA_URL, pas de client : le simulateur seul', () => {
    expect(clientDepuisEnv({ DATA_URL: '' })).toBeNull();
    expect(clientDepuisEnv({})).toBeNull();
    expect(clientDepuisEnv({ DATA_URL: 'http://x/' })).toBeInstanceOf(
      ClientSillage,
    );
  });
});

describe('demandeParDefaut', () => {
  it('seule la demande sur 24 mois sans comparaison a un précalcul', () => {
    expect(demandeParDefaut(demande())).toBe(true);
    expect(demandeParDefaut(demande({ periodeMois: 6 }))).toBe(false);
    expect(demandeParDefaut(demande({ comparer: ['dalgona'] }))).toBe(false);
  });
});

describe('AnalyseSillage', () => {
  it('sans service mais cache actif : la copie des réponses Data', async () => {
    process.env.ANALYSE_CACHE = 'actif';
    try {
      const s = new AnalyseSillage(
        base({ mode: 'reel' }).db,
        null,
        new AnalyseSimulee(),
      );
      expect(provenance(await s.analyser(demande()))).toBe('copie');
    } finally {
      delete process.env.ANALYSE_CACHE;
    }
  });

  it('sans service, rend une analyse simulée', async () => {
    const s = new AnalyseSillage(base().db, null, new AnalyseSimulee());
    const r = await s.analyser(demande());
    expect(provenance(r)).toBe('simulee');
  });

  it("rend l'analyse du service et la garde pour le repli", async () => {
    const { f, appels } = faux(json(exemple('pistache_analyse.json')));
    const { s, ecrites } = source(f);
    const r = await s.analyser(demande());
    expect(provenance(r)).toBe('precalculee');
    expect(r.etat === 'recue' && r.resultat.verdict.score).toBe(66);
    expect(appels).toEqual(['POST http://data/sillage/analyses']);
    expect(ecrites).toHaveLength(1);
  });

  it('ne garde pas de copie pour un rejeu sur 6 mois', async () => {
    const { f } = faux(json(exemple('pistache_analyse.json')));
    const { s, ecrites } = source(f);
    await s.analyser(demande({ periodeMois: 6 }));
    expect(ecrites).toHaveLength(0);
  });

  it('un refus du service met l’analyse en échec avec son message', async () => {
    const { f } = faux(json(exemple('erreur-404.json'), 404));
    const r = await source(f).s.analyser(
      demande({ tendance: { ...demande().tendance, slug: 'fleur-oranger' } }),
    );
    expect(r).toEqual({
      etat: 'echec',
      message: 'Aucune série Google Trends collectée pour fleur-oranger',
    });
  });

  it('503 : se replie sur l’analyse précalculée du service', async () => {
    const { f, appels } = faux(
      json(exemple('erreur-503.json'), 503),
      json(exemple('pistache_analyse.json')),
    );
    const r = await source(f).s.analyser(demande());
    expect(provenance(r)).toBe('precalculee');
    expect(appels[1]).toBe('GET http://data/sillage/analyses/pistache');
  });

  it('réponse hors contrat : traitée comme une panne', async () => {
    const { f } = faux(json({ mode: 'reel' }), json({}, 500));
    const r = await source(f).s.analyser(demande());
    expect(provenance(r)).toBe('simulee');
  });

  it('service injoignable : la copie en base, sans appeler le précalcul', async () => {
    const copie = {
      mode: 'reel',
      marche: 'FR',
      periode: 'x',
      messages: [],
      chaine: { notes: [], matieres: [], prix: [] },
      verdict: {},
    };
    const { f, appels } = faux(new TypeError('fetch failed'));
    const r = await source(f, copie).s.analyser(demande());
    expect(provenance(r)).toBe('copie');
    expect(appels).toHaveLength(1);
  });

  it('service injoignable et pas de copie : le simulateur', async () => {
    const { f } = faux(new TypeError('fetch failed'));
    const r = await source(f).s.analyser(demande());
    expect(provenance(r)).toBe('simulee');
  });

  it('rejeu non par défaut : jamais de copie, le simulateur', async () => {
    const { f } = faux(new TypeError('fetch failed'));
    const r = await source(f, { mode: 'reel' }).s.analyser(
      demande({ periodeMois: 12 }),
    );
    expect(provenance(r)).toBe('simulee');
  });
});
