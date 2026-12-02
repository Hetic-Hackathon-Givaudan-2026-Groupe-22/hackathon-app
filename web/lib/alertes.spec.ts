import { describe, expect, it } from 'vitest';
import type { Decision } from './historique';
import { surveillees } from './alertes';

const d = (
  slug: string,
  decision: Decision['decision'],
  decideLe: string,
): Decision => ({
  analyseId: 1,
  tendance: { slug, nom: slug },
  propose: 'durable',
  retenu: 'durable',
  decision,
  statut: 'valide',
  score: 70,
  justification: null,
  decidePar: null,
  decideLe,
});

describe('surveillees', () => {
  it('garde la dernière décision de chaque tendance, quand elle est « Surveiller »', () => {
    const res = surveillees([
      d('yuzu', 'surveiller', '2026-11-01'),
      d('yuzu', 'suivre', '2026-11-20'),
      d('ube', 'surveiller', '2026-11-10'),
      d('sesame', 'ignorer', '2026-11-12'),
    ]);
    expect(res.map((x) => x.tendance.slug)).toEqual(['ube']);
  });
});
