'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from '@/i18n/navigation';
import { apiGet, apiPost } from '@/lib/api';
import { surveillees } from '@/lib/alertes';
import type { Decision } from '@/lib/historique';
import { useTd } from '@/lib/traduction';

// Cloche « Alertes » de la maquette finale (#bellBtn) : les tendances
// surveillées. Sillage ne détecte pas encore les changements depuis la
// décision : chaque alerte le dit, rien n'est inventé (ADR 0017).
export function ClocheAlertes({ avantOuvrir }: { avantOuvrir: () => void }) {
  const t = useTranslations();
  const td = useTd();
  const router = useRouter();
  const [liste, setListe] = useState<Decision[] | null>(null);

  async function ouvrir() {
    avantOuvrir();
    setListe(surveillees(await apiGet<Decision[]>('/moi/decisions')));
  }

  async function suivre(d: Decision) {
    await apiPost(`/analyses/${d.analyseId}/verdict/decision`, {
      decision: 'suivre',
      justification: t('al_passee_suivre'),
    });
    setListe(null);
    router.push(`/analyses/${d.analyseId}/plan`);
  }

  return (
    <>
      <button
        className="bell"
        type="button"
        id="bellBtn"
        title={t('al_titre')}
        aria-label={t('al_alertes')}
        onClick={ouvrir}
      >
        <span className="ml">{t('al_alertes')}</span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" />
        </svg>
      </button>
      {liste &&
        createPortal(
          <div
            className="modal"
            id="modal"
            role="presentation"
            onClick={() => setListe(null)}
            onKeyDown={(e) => e.key === 'Escape' && setListe(null)}
          >
            <div
              className="mpanel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="mTitle"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="phead">
                <h3 id="mTitle">{t('al_alertes')}</h3>
                <button
                  className="x"
                  id="mClose"
                  type="button"
                  autoFocus
                  onClick={() => setListe(null)}
                >
                  {t('fermer')}
                </button>
              </div>
              <div id="mBody">
                {liste.length === 0 ? (
                  <p>{t('al_aucune')}</p>
                ) : (
                  <>
                    <p className="note" style={{ margin: 0 }}>
                      {t('al_intro')}
                    </p>
                    <div className="nlist">
                      {liste.map((d) => (
                        <div key={d.tendance.slug}>
                          <b
                            style={{
                              display: 'flex',
                              gap: 7,
                              alignItems: 'center',
                            }}
                          >
                            {td(d.tendance.nom)}
                            <span className="chip wait">
                              {t('al_surveillee')}
                            </span>
                          </b>
                          <span>{t('al_rien_de_nouveau')}</span>
                          <div className="r">
                            <button
                              className="btn sm"
                              type="button"
                              onClick={() => suivre(d)}
                            >
                              {t('al_passer_suivre')}
                            </button>
                            <button
                              className="btn ghost sm"
                              type="button"
                              onClick={() => {
                                setListe(null);
                                router.push(`/analyses/${d.analyseId}/verdict`);
                              }}
                            >
                              {t('al_voir_verdict')}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
