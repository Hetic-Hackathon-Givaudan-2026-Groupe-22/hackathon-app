import { describe, expect, it } from 'vitest';
import type { Message } from './analyse';
import {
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
      regle(criteres({ score: 80, sources: 3, pays: 6, produits: 12 }))
        .conclusion,
    ).toBe('suivre');
  });

  it('un critère à venir ne compte pas comme rempli', () => {
    const r = regle(
      criteres({ score: 80, sources: 3, pays: 6, produits: null }),
    );
    expect(r).toEqual({ remplis: 3, aVenir: 1, conclusion: 'surveiller' });
  });

  it('Ne pas suivre sous le score de 55', () => {
    expect(
      regle(criteres({ score: 40, sources: 3, pays: 6, produits: null }))
        .conclusion,
    ).toBe('ignorer');
  });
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
