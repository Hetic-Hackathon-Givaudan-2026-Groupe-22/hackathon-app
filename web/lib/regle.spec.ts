import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DECISION_REGLE, entreesRegle, type ListeMaquette } from './maquette';
import type { Message } from './analyse';
import {
  critereRempli,
  criteres,
  etiquetteScore,
  premierePhrase,
  regle,
  sourcesIndependantes,
} from './regle';

const msg = (editeurs: string[]): Message => ({
  tour: 1,
  agent: 'Veilleur',
  repondA: null,
  relation: null,
  contenu: '',
  statut: 'etabli',
  position: 50,
  sources: editeurs.map((editeur) => ({
    titre: editeur,
    editeur,
    date: '2026-11-01',
    url: null,
    verifiee: true,
  })),
});

describe('sourcesIndependantes', () => {
  it('compte chaque éditeur extérieur une fois, sans les modèles de l’équipe', () => {
    const s = sourcesIndependantes([
      msg(['Google Trends']),
      msg(['Équipe G22 — sillage-ml', 'Google Trends']),
      msg(['FRED']),
    ]);
    expect(s.map((x) => x.editeur)).toEqual(['Google Trends', 'FRED']);
  });
});

describe('regle', () => {
  it('Suivre à 4 critères sur 4', () => {
    expect(
      regle(criteres({ score: 80, sources: 3, pays: 6, maintien: true }))
        .conclusion,
    ).toBe('suivre');
  });

  it('un critère à venir ne compte pas comme rempli', () => {
    const r = regle(
      criteres({ score: 80, sources: 3, pays: 6, maintien: null }),
    );
    expect(r).toEqual({ remplis: 3, aVenir: 1, conclusion: 'surveiller' });
  });

  it('Ne pas suivre sous le score de 55', () => {
    expect(
      regle(criteres({ score: 40, sources: 3, pays: 6, maintien: null }))
        .conclusion,
    ).toBe('ignorer');
  });
});

describe('règle sur les données réelles (contrat maquette v0.4.0)', () => {
  const liste = JSON.parse(
    readFileSync(
      join(
        import.meta.dirname,
        '../../ia/maquette/maquette_donnees_v0.4.0.json',
      ),
      'utf8',
    ),
  ) as ListeMaquette;

  it.each(liste.tendances.map((t) => [t.slug, t] as const))(
    '%s : même conclusion et mêmes critères que la Data',
    (_slug, t) => {
      const liste = criteres(entreesRegle(t));
      expect(regle(liste).conclusion).toBe(DECISION_REGLE[t.regle.conclusion]);
      expect(liste.map(critereRempli)).toEqual(
        t.regle.criteres.map((c) => c.ok),
      );
    },
  );
});

describe('etiquetteScore', () => {
  it('une source unique reste à confirmer', () => {
    expect(etiquetteScore({ propose: 'durable', score: 90 }, 1).cle).toBe(
      'a_confirmer',
    );
    expect(etiquetteScore({ propose: 'durable', score: 90 }, 2).cle).toBe(
      'durable',
    );
    expect(etiquetteScore({ propose: 'buzz', score: 20 }, 2).cle).toBe('buzz');
  });
});

describe('premierePhrase', () => {
  it('coupe après la première phrase', () => {
    expect(premierePhrase('Le prix monte de 12,1 %. Il reste haut.')).toBe(
      'Le prix monte de 12,1 %.',
    );
  });
});
