'use client';

import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { etapes } from '@/lib/etapes';

// Les six étapes du design ; l'étape courante est en noir, les étapes
// indisponibles depuis la page courante sont grisées
export function NavEtapes() {
  const t = useTranslations();
  const chemin = usePathname();
  return (
    <nav className="steps" aria-label={t('etapes')}>
      {etapes(chemin).map((e, i) => {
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
