'use client';

import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { useDerniereAnalyse } from '@/lib/derniere-analyse';
import { etapes } from '@/lib/etapes';

// Les cinq étapes de la maquette (US-45) : l'étape courante est mise en
// évidence ; une étape indisponible dit pourquoi au survol
export function NavEtapes() {
  const t = useTranslations();
  const chemin = usePathname();
  const derniere = useDerniereAnalyse();
  return (
    <nav className="steps" aria-label={t('etapes')}>
      {etapes(chemin, derniere?.id ?? null).map((e, i) => {
        const libelle = `${i + 1} · ${t(e.cle)}`;
        return e.href ? (
          <Link
            key={e.cle}
            href={e.href}
            className="step"
            aria-current={e.courante ? 'page' : undefined}
          >
            {libelle}
          </Link>
        ) : (
          <span
            key={e.cle}
            className="step off"
            aria-disabled="true"
            title={t('etape_indisponible')}
          >
            {libelle}
          </span>
        );
      })}
    </nav>
  );
}
