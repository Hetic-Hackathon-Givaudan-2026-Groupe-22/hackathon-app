import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import type { VueAnalyse } from './resultat-analyse';
import { SuiviAnalyse } from './suivi-analyse';

async function Suivi({
  params,
  vue,
}: {
  params: Promise<{ id: string }>;
  vue: VueAnalyse;
}) {
  const { id } = await params;
  return <SuiviAnalyse id={id} vue={vue} />;
}

// Une étape du parcours sur l'analyse ouverte : Agents, Constellation ou Verdict
export function PageVue({
  params,
  vue,
}: {
  params: Promise<{ id: string }>;
  vue: VueAnalyse;
}) {
  const t = useTranslations();
  return (
    <Suspense fallback={<p className="note view">{t('chargement')}</p>}>
      <Suivi params={params} vue={vue} />
    </Suspense>
  );
}
