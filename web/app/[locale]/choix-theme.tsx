'use client';

import { useTranslations } from 'next-intl';
import { changerTheme, useTheme } from '@/lib/theme';

// « Mode sombre / Mode clair » dans le menu « Plus » (US-80)
export function ChoixTheme() {
  const t = useTranslations();
  const theme = useTheme();
  return (
    <div className="langsw" role="group" aria-label={t('theme')}>
      {(['sombre', 'clair'] as const).map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={theme === m}
          onClick={() => changerTheme(m)}
        >
          {t(m === 'sombre' ? 'theme_sombre' : 'theme_clair')}
        </button>
      ))}
    </div>
  );
}
