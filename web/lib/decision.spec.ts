import { describe, expect, it } from 'vitest';
import type { Verdict } from './analyse';
import { decisionPrise, etatDecision } from './decision';

const v = (o: Partial<Verdict>): Verdict => ({
  propose: 'durable',
  score: 70,
  fiabilite: 'moyenne',
  explicationFiabilite: '',
  raisons: [],
  reserve: null,
  statut: 'propose',
  final: null,
  justification: null,
  decidePar: null,
  decideLe: null,
  ...o,
});

describe('decisionPrise', () => {
  it('rien tant que le verdict est seulement proposé', () => {
    expect(decisionPrise(v({}))).toBeNull();
    expect(decisionPrise(undefined)).toBeNull();
  });

  it('lit la décision enregistrée', () => {
    expect(decisionPrise(v({ statut: 'valide', decision: 'surveiller' }))).toBe(
      'surveiller',
    );
  });

  it('traduit une ancienne décision buzz ou durable', () => {
    expect(decisionPrise(v({ statut: 'valide' }))).toBe('suivre');
    expect(decisionPrise(v({ statut: 'valide', propose: 'buzz' }))).toBe(
      'ignorer',
    );
    expect(decisionPrise(v({ statut: 'modifie', final: 'buzz' }))).toBe(
      'ignorer',
    );
  });
});

describe('etatDecision', () => {
  it('donne l’étiquette de la maquette', () => {
    expect(etatDecision(v({}))?.cle).toBe('decision_attendue');
    expect(
      etatDecision(v({ statut: 'valide', decision: 'suivre' }))?.classe,
    ).toBe('go');
    expect(
      etatDecision(v({ statut: 'valide', decision: 'ignorer' })),
    ).toBeNull();
  });
});
