'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { apiGet } from '@/lib/api';
import { decisionPrise, decisionProposee } from '@/lib/decision';
import { formatDateHeure } from '@/lib/format';
import type { Decision } from '@/lib/historique';
import { useTd } from '@/lib/traduction';

// Les plus récentes ; la page Historique les garde toutes (US-30, US-31)
const MAX = 8;
const CHIP = { suivre: 'go', surveiller: 'wait', ignorer: 'off' } as const;

// US-58 : « Mémoire de l'équipe », qui a tranché quoi et quand ; une ligne
// rouvre le verdict de cette analyse-là
export function HistoriqueVerdict({
  courante,
  maj,
}: {
  courante: number;
  // Relu à chaque nouvelle décision
  maj: string | null;
}) {
  const t = useTranslations();
  const td = useTd();
  const locale = useLocale();
  const router = useRouter();
  const [lignes, setLignes] = useState<Decision[] | null>(null);

  useEffect(() => {
    apiGet<Decision[]>('/analyses/decisions')
      .then(setLignes)
      .catch(() => setLignes([]));
  }, [maj]);

  const ouvrir = (d: Decision) =>
    router.push(`/analyses/${d.analyseId}/verdict`);

  return (
    <div className="card hist" id="hist">
      <div className="phead">
        <div>
          <div className="eyebrow">{t('memoire_de_l_equipe')}</div>
          <h3>{t('historique_des_decisions')}</h3>
        </div>
        <span className="note">{t('vd_hist_note')}</span>
      </div>
      <div className="tablewrap" id="histList">
        {lignes === null ? (
          <p className="note">{t('chargement')}</p>
        ) : lignes.length === 0 ? (
          <p className="note">{t('vd_hist_vide')}</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t('date')}</th>
                <th>{t('tendance')}</th>
                <th>{t('vd_decision')}</th>
                <th>{t('vd_ecart')}</th>
                <th>{t('vd_par')}</th>
                <th>{t('raison')}</th>
              </tr>
            </thead>
            <tbody>
              {lignes.slice(0, MAX).map((d) => {
                const prise =
                  decisionPrise({
                    statut: d.statut,
                    propose: d.propose,
                    final: d.statut === 'modifie' ? d.retenu : null,
                    decision: d.decision ?? null,
                  }) ?? 'suivre';
                const ecart = prise !== decisionProposee(d);
                return (
                  <tr
                    key={d.analyseId}
                    className={`hrow${d.analyseId === courante ? ' sel' : ''}`}
                    tabIndex={0}
                    title={t('vd_hist_revoir')}
                    onClick={() => ouvrir(d)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        ouvrir(d);
                      }
                    }}
                  >
                    <td className="mono">
                      {formatDateHeure(d.decideLe, locale)}
                    </td>
                    <td>
                      <b>{td(d.tendance.nom)}</b>
                    </td>
                    <td>
                      <span className={`chip ${CHIP[prise]}`}>
                        {t(`vd_${prise}`)}
                      </span>
                    </td>
                    <td>
                      {ecart ? (
                        <span className="chip risk">{t('vd_change')}</span>
                      ) : (
                        <span className="note">{t('aucun')}</span>
                      )}
                    </td>
                    <td>{d.decidePar}</td>
                    <td>{d.justification ?? '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {lignes && lignes.length > MAX && (
        <Link href="/historique" className="lnk">
          {t('vd_hist_tout', { n: lignes.length })}
        </Link>
      )}
    </div>
  );
}
