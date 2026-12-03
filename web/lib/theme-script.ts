// Mode sombre ou clair (US-80) : ce que lit aussi le serveur (layout), hors
// du module client
export type Theme = 'sombre' | 'clair';

export const CLE_THEME = 'sillage.theme';

export function lireTheme(brut: string | null): Theme {
  return brut === 'clair' ? 'clair' : 'sombre';
}

// Script exécuté dans <head>, avant le premier rendu : pas d'éclair sombre
export const SCRIPT_THEME = `try{if(localStorage.getItem('${CLE_THEME}')==='clair')document.documentElement.dataset.theme='clair'}catch(e){}`;
