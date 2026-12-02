// Les cinq étapes du parcours, nommées par ce qu'on y fait (US-45, maquette finale).
// Les étapes 2 à 5 portent sur une analyse : celle ouverte, sinon la dernière
// ouverte (US-46) ; sans aucune, elles sont grisées et disent pourquoi.

export type Etape = {
  cle:
    | 'etape_tendances'
    | 'etape_analyse'
    | 'etape_traduction'
    | 'etape_verdict'
    | 'etape_plan';
  // null : étape indisponible tant qu'aucune analyse n'a été ouverte
  href: string | null;
  courante: boolean;
};

// Identifiant de l'analyse ouverte, lu dans le chemin /analyses/<id>/…
export function analyseOuverte(chemin: string): string | null {
  const m = /^\/analyses\/([^/]+)/.exec(chemin);
  return m ? decodeURIComponent(m[1]) : null;
}

export function etapes(
  chemin: string,
  derniere: string | null = null,
): Etape[] {
  const id = analyseOuverte(chemin) ?? derniere;
  const base = id ? `/analyses/${encodeURIComponent(id)}` : null;
  const sous = (s: string) => (base ? `${base}${s}` : null);
  const liste: Omit<Etape, 'courante'>[] = [
    { cle: 'etape_tendances', href: '/tendances' },
    { cle: 'etape_analyse', href: sous('') },
    { cle: 'etape_traduction', href: sous('/constellation') },
    { cle: 'etape_verdict', href: sous('/verdict') },
    { cle: 'etape_plan', href: sous('/plan') },
  ];
  return liste.map((e) => ({ ...e, courante: estCourante(e.href, chemin) }));
}

function estCourante(href: string | null, chemin: string): boolean {
  if (!href) return false;
  // La fiche d'une tendance appartient encore à l'étape Tendances
  if (href === '/tendances') return chemin.startsWith('/tendances');
  return chemin === href;
}
