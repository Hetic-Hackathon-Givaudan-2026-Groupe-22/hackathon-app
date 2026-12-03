import type { Lieu, TendanceResume } from './api';

// Le contrat Data situe une tendance par pays (5 marchés suivis) ; sans ville,
// le globe la place dans la ville principale du pays
const VILLE_DU_PAYS: Record<Lieu['pays'], string> = {
  AE: 'Dubaï',
  FR: 'Paris',
  JP: 'Tokyo',
  KR: 'Séoul',
  US: 'New York',
};

export function villeDe(lieu: Lieu): string {
  return lieu.ville ?? VILLE_DU_PAYS[lieu.pays];
}

// Trajet d'une tendance : premier marché touché, puis les suivants (M4)
export function trajet(t: TendanceResume): {
  depart: string | null;
  arrivees: string[];
} {
  return {
    depart: t.origine ? villeDe(t.origine) : null,
    arrivees: t.destinations.map(villeDe),
  };
}

// « Japon → Émirats arabes unis, États-Unis, France » ; null si la Data ne l'a pas encore
export function texteTrajet(
  t: TendanceResume,
  max = 3,
  nom: (fr: string) => string = (fr) => fr,
): string | null {
  if (!t.origine) return null;
  const suite = t.destinations.slice(0, max).map((l) => nom(l.nomPays));
  return suite.length
    ? `${nom(t.origine.nomPays)} → ${suite.join(', ')}`
    : nom(t.origine.nomPays);
}

// Un champ que la Data n'a pas encore fourni (« * » : la tendance entière)
export function aVenir(t: TendanceResume, champ: string): boolean {
  return t.manquants.some((m) => m.champ === champ || m.champ === '*');
}
