'use client';

import { useLocale, useTranslations } from 'next-intl';
import cles from './cles-traduction.json';
import { nomTraduit } from './noms';

// Texte venu des données ou d'une table de libellés (statut, famille, métier) :
// traduit s'il a une clé dans messages/*.json, laissé tel quel sinon (ADR 0016)
export function useTd() {
  const t = useTranslations();
  const locale = useLocale();
  return (fr: string): string => {
    const cle = (cles as Record<string, string>)[fr];
    if (cle && t.has(cle as never)) return t(cle as never);
    // Noms des données : pays, tendances, unités, agents (US-79)
    return nomTraduit(fr, locale) ?? fr;
  };
}
