'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { useEffect, useState } from 'react';
import { apiGet } from '@/lib/api';
import type { Analyse } from '@/lib/analyse';
import { BarreTendance, useResume } from './barre-tendance';
import type { VueAnalyse } from './page-vue';
import { VueAgents } from './vue-agents';
import { VueConstellation } from './vue-constellation';
import { VueVerdict } from './vue-verdict';

// US-14 : suivi d'une analyse lancée, interrogée chaque seconde (ADR 0007)
export function SuiviAnalyse({
  id,
  vue = 'tour',
}: {
  id: string;
  vue?: VueAnalyse;
}) {
  const tr = useTranslations();
  const [analyse, setAnalyse] = useState<Analyse | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let fini = false;
    let minuteur: ReturnType<typeof setTimeout>;
    async function interroger() {
      try {
        const a = await apiGet<Analyse>(`/analyses/${encodeURIComponent(id)}`);
        setAnalyse(a);
        setErreur(null);
        if (a.statut !== 'en_cours') fini = true;
      } catch (e) {
        setErreur((e as Error).message);
      }
      if (!fini) minuteur = setTimeout(interroger, 1000);
    }
    interroger();
    return () => {
      fini = true;
      clearTimeout(minuteur);
    };
  }, [id]);

  // Résumé de la tendance (catalogue Data) : barre, couleur et Constellation
  const resume = useResume(analyse?.perimetre.tendance.slug);
  // undefined : pas encore lue ; null : tendance sans famille (6 plats salés du contrat v0.3.2)
  const famille = resume === undefined ? undefined : (resume?.famille ?? null);

  if (erreur && !analyse)
    return (
      <div className="empty view">
        {erreur}
        <Link href="/tendances" className="lnk">
          {tr('retour_aux_tendances')}
        </Link>
      </div>
    );
  if (!analyse) return <p className="note view">{tr('chargement')}</p>;
  // Le service Data a refusé l'analyse : son message, pas un résultat inventé
  if (analyse.statut === 'echec')
    return (
      <div className="empty view">
        <b>{tr('analyse_impossible')}</b>
        <span>{analyse.erreur}</span>
        <Link href="/tendances" className="lnk">
          {tr('retour_aux_tendances')}
        </Link>
      </div>
    );

  const enCours = analyse.statut === 'en_cours';

  return (
    <>
      <BarreTendance analyse={analyse} resume={resume} />
      {vue === 'verdict' && !enCours ? (
        <section className="view" id="v-verdict">
          <VueVerdict analyse={analyse} resume={resume} onMaj={setAnalyse} />
        </section>
      ) : vue === 'chaine' && !enCours ? (
        <section className="view" id="v-constellation">
          {/* La scène lit la famille à son ouverture : elle attend de l'avoir lue,
              même absente (gris « À venir ») */}
          {famille !== undefined && (
            <VueConstellation
              key={famille ?? 'sans-famille'}
              analyse={analyse}
              famille={famille ?? ''}
            />
          )}
        </section>
      ) : (
        // L'analyse, et pendant qu'elle tourne, l'avancement des agents
        <section className="view" id="v-agents">
          <VueAgents analyse={analyse} resume={resume} />
        </section>
      )}
    </>
  );
}
