// Visite guidée de la maquette finale (TOUR, US-37) : une étape par action,
// l'écran autour de l'élément montré s'assombrit
export type Vue = 'tendances' | 'analyse' | 'traduction' | 'verdict' | 'plan';

export type Etape = {
  vue: Vue;
  // Élément montré ; sans élément (ou absent), la carte se centre
  cible: string | null;
  // Rubrique du sommaire (clé de traduction vg_k_…)
  rubrique: string;
  pad?: number;
};

export const ETAPES: Etape[] = [
  { vue: 'tendances', cible: null, rubrique: 'bienvenue' },
  { vue: 'tendances', cible: '#topPick', rubrique: 'tendances' },
  { vue: 'tendances', cible: '#suggList', rubrique: 'tendances' },
  { vue: 'tendances', cible: '#searchForm', rubrique: 'tendances' },
  { vue: 'tendances', cible: '#globebox', rubrique: 'tendances' },
  { vue: 'analyse', cible: '#trendBar', rubrique: 'analyse' },
  { vue: 'analyse', cible: '#recapBar', rubrique: 'analyse' },
  { vue: 'analyse', cible: '#feed', rubrique: 'analyse' },
  { vue: 'traduction', cible: '.constbox', rubrique: 'traduction' },
  { vue: 'verdict', cible: '#vbody .concl', rubrique: 'verdict' },
  { vue: 'verdict', cible: '#vbody .rulec', rubrique: 'verdict' },
  { vue: 'verdict', cible: '[data-how]', rubrique: 'verdict', pad: 10 },
  { vue: 'verdict', cible: '#vbody .opts', rubrique: 'verdict' },
  { vue: 'verdict', cible: '#whyBox', rubrique: 'verdict' },
  { vue: 'verdict', cible: '#validate', rubrique: 'verdict', pad: 8 },
  { vue: 'plan', cible: '#poles', rubrique: 'plan' },
  { vue: 'plan', cible: '#send', rubrique: 'plan', pad: 8 },
  { vue: 'plan', cible: null, rubrique: 'fin' },
];

// Le chemin d'une vue ; sans analyse ouverte, les étapes d'analyse restent
// sur la liste des tendances
export function cheminVue(vue: Vue, analyse: string | null): string {
  if (vue === 'tendances' || !analyse) return '/tendances';
  const base = `/analyses/${analyse}`;
  return vue === 'analyse'
    ? base
    : vue === 'traduction'
      ? `${base}/constellation`
      : `${base}/${vue}`;
}

// Le sommaire : chaque rubrique, sa première étape et son nombre d'étapes
// (sans la première ni la dernière étape)
export function sommaire(): { rubrique: string; debut: number; n: number }[] {
  const res: { rubrique: string; debut: number; n: number }[] = [];
  ETAPES.forEach((e, i) => {
    if (i === 0 || i === ETAPES.length - 1) return;
    const r = res.find((x) => x.rubrique === e.rubrique);
    if (r) r.n++;
    else res.push({ rubrique: e.rubrique, debut: i, n: 1 });
  });
  return res;
}

// tourPlace : où poser la carte autour du trou (dessous, dessus, à droite,
// à gauche, sinon en bas au centre), dans la fenêtre
export function placerCarte(
  trou: { L: number; T: number; W: number; H: number },
  carte: { w: number; h: number },
  vue: { w: number; h: number },
): { x: number; y: number } {
  const { L, T, W, H } = trou;
  const { w: cw, h: ch } = carte;
  const { w: vw, h: vh } = vue;
  let cx: number;
  let cy: number;
  if (T + H + ch + 14 < vh) {
    cy = T + H + 12;
    cx = L;
  } else if (T - ch - 14 > 0) {
    cy = T - ch - 12;
    cx = L;
  } else if (L + W + cw + 14 < vw) {
    cx = L + W + 12;
    cy = T;
  } else if (L - cw - 14 > 0) {
    cx = L - cw - 12;
    cy = T;
  } else {
    cx = (vw - cw) / 2;
    cy = vh - ch - 16;
  }
  return {
    x: Math.max(16, Math.min(vw - cw - 16, cx)),
    y: Math.max(16, Math.min(vh - ch - 16, cy)),
  };
}
