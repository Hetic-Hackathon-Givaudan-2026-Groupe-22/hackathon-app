// Les six étapes du parcours, comme dans l'en-tête du design Sillage.
// Les étapes 2 à 5 portent sur une analyse : sans analyse ouverte, elles sont grisées.

export type Etape = {
  cle:
    | 'etape_sillages'
    | 'etape_agents'
    | 'etape_constellation'
    | 'etape_verdict'
    | 'etape_alerte'
    | 'etape_donnees';
  // null : étape indisponible depuis la page courante
  href: string | null;
  courante: boolean;
};

// Identifiant de l'analyse ouverte, lu dans le chemin /analyses/<id>/…
export function analyseOuverte(chemin: string): string | null {
  const m = /^\/analyses\/([^/]+)/.exec(chemin);
  return m ? decodeURIComponent(m[1]) : null;
}

export function etapes(chemin: string): Etape[] {
  const id = analyseOuverte(chemin);
  const base = id ? `/analyses/${encodeURIComponent(id)}` : null;
  const sous = (s: string) => (base ? `${base}${s}` : null);
  const liste: Omit<Etape, 'courante'>[] = [
    { cle: 'etape_sillages', href: '/tendances' },
    { cle: 'etape_agents', href: sous('') },
    { cle: 'etape_constellation', href: sous('/constellation') },
    { cle: 'etape_verdict', href: sous('/verdict') },
    { cle: 'etape_alerte', href: sous('/plan') },
    // Le hub de données arrive avec le ticket #145
    { cle: 'etape_donnees', href: null },
  ];
  return liste.map((e) => ({ ...e, courante: estCourante(e.href, chemin) }));
}

function estCourante(href: string | null, chemin: string): boolean {
  if (!href) return false;
  // La fiche d'une tendance appartient encore à l'étape Sillages
  if (href === '/tendances') return chemin.startsWith('/tendances');
  return chemin === href;
}
