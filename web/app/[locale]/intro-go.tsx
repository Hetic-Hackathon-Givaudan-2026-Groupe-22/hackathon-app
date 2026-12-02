'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useSession } from '@/lib/session';
import { Acces } from './acces';

// « Choisir une tendance » de la maquette finale (#introGo) : connecté, on va
// aux tendances ; sinon la boîte d'accès (#auth) s'ouvre à sa place (ADR 0012)
export function IntroGo() {
  const t = useTranslations();
  const router = useRouter();
  const { utilisateur } = useSession();
  const [acces, setAcces] = useState(false);
  if (acces && !utilisateur) return <Acces />;
  return (
    <button
      className="btn intro-go"
      type="button"
      id="introGo"
      onClick={() => (utilisateur ? router.push('/tendances') : setAcces(true))}
    >
      {t('choisir_une_tendance')}
    </button>
  );
}
