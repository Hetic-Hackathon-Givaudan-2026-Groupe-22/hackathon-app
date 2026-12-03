'use client';

import { useLocale, useTranslations } from 'next-intl';
import { pct, sens, type Horizons } from '@/lib/maquette';

// Trois horizons, 1 · 3 · 6 mois, sur une ligne (tableau) : « −5,9 · 0,4 · −16,7 % ».
// Une valeur absente s'affiche « — » avec sa raison au survol (ADR 0017).
export function Tri({ v }: { v: Horizons }) {
  const t = useTranslations();
  const locale = useLocale();
  const nombre = (x: number | null) =>
    x === null ? '—' : pct(x, locale).replace(' %', '');
  return (
    <span className="tri">
      {v.map((x, i) => (
        <span key={i}>
          {i > 0 && <em>·</em>}
          <i
            className={sens(x)}
            title={x === null ? t('mq_sans_valeur') : undefined}
          >
            {nombre(x)}
          </i>
        </span>
      ))}
      <em> %</em>
    </span>
  );
}

// Les mêmes, l'un sous l'autre avec leur horizon (cartes)
export function Triv({ v }: { v: Horizons }) {
  const t = useTranslations();
  const locale = useLocale();
  const horizons = ['mq_1m', 'mq_3m', 'mq_6m'] as const;
  return (
    <span className="triv">
      {v.map((x, i) => (
        <i key={horizons[i]}>
          <em>{t(horizons[i])}</em>
          <b
            className={sens(x)}
            title={x === null ? t('mq_sans_valeur') : undefined}
          >
            {pct(x, locale)}
          </b>
        </i>
      ))}
    </span>
  );
}
