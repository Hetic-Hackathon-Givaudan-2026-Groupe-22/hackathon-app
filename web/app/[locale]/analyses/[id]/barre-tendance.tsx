'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { apiGet, type TendanceResume } from '@/lib/api';
import type { Analyse } from '@/lib/analyse';
import { texteTrajet } from '@/lib/catalogue';
import { garderDerniere } from '@/lib/derniere-analyse';
import { couleurFamille, ETEINT, statutTendance } from '@/lib/famille';
import { etatDecision } from '@/lib/decision';
import { useTd } from '@/lib/traduction';

// Résumé de la tendance d'une analyse (catalogue Data), relu une fois par analyse
export function useResume(slug: string | undefined) {
  const [resume, setResume] = useState<TendanceResume | null | undefined>();
  useEffect(() => {
    if (!slug) return;
    apiGet<TendanceResume>(`/tendances/${encodeURIComponent(slug)}`)
      .then(setResume)
      .catch(() => setResume(null));
  }, [slug]);
  return resume;
}

// Barre « Tendance analysée » de la maquette, sur les écrans d'une analyse :
// toute la barre mène à la liste des tendances pour en changer (US-42, US-63)
export function BarreTendance({
  analyse,
  resume,
}: {
  analyse: Analyse;
  resume: TendanceResume | null | undefined;
}) {
  const t = useTranslations();
  const td = useTd();
  const router = useRouter();
  const { slug, nom } = analyse.perimetre.tendance;

  // Retenue pour y revenir depuis la liste des tendances (US-46)
  const chemin = usePathname();
  useEffect(() => {
    garderDerniere({ id: String(analyse.id), slug, nom, chemin });
  }, [analyse.id, slug, nom, chemin]);

  const eteinte = resume?.statut === 'eteint';
  const tc = eteinte ? ETEINT : couleurFamille(resume?.famille ?? null);
  const statut = resume?.statut ? statutTendance(resume.statut) : null;
  const decision = etatDecision(analyse.verdict);
  const trajet = resume ? texteTrajet(resume, 3, td) : null;
  const changer = () => router.push('/tendances');
  // Le score de l'analyse ouverte, le même que sur son verdict (US-66)
  const score = analyse.verdict?.score ?? resume?.score ?? null;

  return (
    <div
      className="trendbar gutter"
      id="trendBar"
      style={{ '--tc': tc } as React.CSSProperties}
      onClick={(e) => {
        if (!(e.target as HTMLElement).closest('a,button')) changer();
      }}
    >
      <div className="tb-in">
        <button
          className="btn sm tb-b"
          type="button"
          id="trendPick"
          onClick={changer}
        >
          {t('changer_de_tendance')} <span aria-hidden="true">▾</span>
        </button>
        <span className="tb-l">{t('tendance_analysee')}</span>
        <span className="tb-n">
          <i className="dot" style={{ background: `rgb(${tc})` }} />
          {td(nom)}
        </span>
        {statut && (
          <span className={`chip ${statut.chip}`}>{td(statut.libelle)}</span>
        )}
        {decision && (
          <span className={`dtag ${decision.classe}`}>{t(decision.cle)}</span>
        )}
        {trajet && <span className="tb-r">{td(trajet)}</span>}
        {score != null && (
          <span className="tb-s">
            {t('score')} <b>{score}</b>
            <small>/100</small>
          </span>
        )}
      </div>
    </div>
  );
}
