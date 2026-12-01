// « Rejouer le passé » (design, vue Constellation) sur les vraies courbes du
// service Data : séries Google Trends par pays et phases M3 (contrat v0.3.0).
// Les indices sont relatifs à chaque pays : jamais additionnés ni moyennés.

export type Point = { date: string; indice: number };
export type Serie = { code: string; nomPays: string; points: Point[] };
export type Phase = {
  pays: string;
  debut: string;
  fin: string;
  phase: 'emergence' | 'croissance' | 'plateau' | 'repli' | 'faible_attention';
};

export type Courbe = {
  slug: string;
  periodeMois: number;
  dateFigee: string | null;
  pays: Serie[];
  phases: Phase[];
  comparaison: {
    slug: string;
    nom: string;
    raison: string;
    pays: Serie[];
  } | null;
  avertissement: string;
  provenance?: 'service' | 'copie';
};

// Les mois couverts, dans l'ordre (« 2024-11 », …)
export function mois(c: Courbe): string[] {
  return [
    ...new Set(c.pays.flatMap((s) => s.points.map((p) => p.date))),
  ].sort();
}

// Phase de chaque pays au mois donné
export function phasesAu(c: Courbe, m: string): Phase['phase'][] {
  return c.pays
    .map(
      (s) =>
        c.phases.find((p) => p.pays === s.code && p.debut <= m && m <= p.fin)
          ?.phase,
    )
    .filter((p): p is Phase['phase'] => p !== undefined);
}

// Pastille du design : la phase la plus partagée entre les pays ce mois-là
const LIBELLES: Record<Phase['phase'], { libelle: string; chip: string }> = {
  emergence: { libelle: 'Signal faible détecté', chip: 'wait' },
  croissance: { libelle: 'Sillage qui s’étend', chip: 'go' },
  plateau: { libelle: 'Installée', chip: 'go' },
  repli: { libelle: 'En repli', chip: 'risk' },
  faible_attention: { libelle: 'Éteint', chip: 'off' },
};

export function etatAu(
  c: Courbe,
  m: string,
): { libelle: string; chip: string; pays: number } | null {
  const ph = phasesAu(c, m);
  if (!ph.length) return null;
  const compte = new Map<Phase['phase'], number>();
  for (const p of ph) compte.set(p, (compte.get(p) ?? 0) + 1);
  const [phase, n] = [...compte].sort((a, b) => b[1] - a[1])[0];
  return { ...LIBELLES[phase], pays: n };
}

// « 2024-11 » -> « nov. 2024 »
export function libelleMois(m: string, locale = 'fr-FR'): string {
  return new Date(`${m}-01T00:00:00Z`).toLocaleDateString(locale, {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
