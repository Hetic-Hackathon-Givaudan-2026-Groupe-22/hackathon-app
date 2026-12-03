// Noms venus des données (pays, tendances, unités, agents) : la Data les écrit
// en français ; en anglais, l'interface les traduit (US-79). Un nom inconnu
// reste tel quel.

// Les 5 marchés suivis, par leur nom français
const CODE_PAYS: Record<string, string> = {
  'Émirats arabes unis': 'AE',
  France: 'FR',
  Japon: 'JP',
  'Corée du Sud': 'KR',
  'États-Unis': 'US',
};

const ANGLAIS: Record<string, string> = {
  // Tendances dont le nom français diffère du nom anglais
  Pistache: 'Pistachio',
  'Pâtes à la feta au four': 'Baked feta pasta',
  'Pickle au chamoy': 'Chamoy pickle',
  'Glace au charbon': 'Charcoal ice cream',
  'Chocolat de Dubaï': 'Dubai chocolate',
  'Miel pimenté (hot honey)': 'Hot honey',
  "Lait d'avoine": 'Oat milk',
  "Fleur d'oranger": 'Orange blossom',
  // Unités des cours FRED
  'indice PPI (BLS)': 'PPI index (BLS)',
  'USD / tonne': 'USD / tonne',
  // Sources du service Data (écran Données)
  'Prix des matières (FRED)': 'Raw material prices (FRED)',
  'Pages vues Wikipédia (par langue)': 'Wikipedia page views (by language)',
  'Japon CAA / MEXT': 'Japan CAA / MEXT',
  // Les agents
  Veilleur: 'Watcher',
  Sceptique: 'Sceptic',
  Historien: 'Historian',
  Acheteur: 'Buyer',
  Stratège: 'Strategist',
};

// Le nom dans la langue de l'interface, null si on ne sait pas le traduire
export function nomTraduit(fr: string, locale: string): string | null {
  if (locale === 'fr') return null;
  const code = CODE_PAYS[fr];
  if (code)
    return new Intl.DisplayNames([locale], { type: 'region' }).of(code) ?? null;
  return ANGLAIS[fr] ?? null;
}
