import type { Decision } from './historique';

// Les tendances surveillées (cloche « Alertes » de la maquette, US-77) : la
// dernière décision de chaque tendance, quand c'est « Surveiller »
export function surveillees(decisions: Decision[]): Decision[] {
  const vues = new Set<string>();
  const res: Decision[] = [];
  for (const d of [...decisions].sort((a, b) =>
    b.decideLe.localeCompare(a.decideLe),
  )) {
    if (vues.has(d.tendance.slug)) continue;
    vues.add(d.tendance.slug);
    if (d.decision === 'surveiller') res.push(d);
  }
  return res;
}
