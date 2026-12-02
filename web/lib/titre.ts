import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

// Titre d'onglet de la maquette finale (tabTitle) : « Verdict · Sillage »,
// traduit selon la langue de la page
export function titreOnglet(cle: string) {
  return async ({
    params,
  }: {
    params: Promise<{ locale: string }>;
  }): Promise<Metadata> => {
    const { locale } = await params;
    const t = await getTranslations({ locale: locale === 'en' ? 'en' : 'fr' });
    return { title: `${t(cle as never)} · Sillage` };
  };
}
