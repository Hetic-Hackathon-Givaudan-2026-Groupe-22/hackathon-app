'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from '@/i18n/navigation';
import { useSession } from '@/lib/session';
import { ChoixLangue } from './choix-langue';
import { ChoixTheme } from './choix-theme';
import { ChangerMotDePasse } from './mot-de-passe';

// « Mon profil » de la maquette finale (#profBtn) : identité, langue, visite
// guidée, profil métier, mot de passe, décisions, déconnexion
export function ProfilModal({
  onFermer,
  onVisite,
}: {
  onFermer: () => void;
  onVisite: () => void;
}) {
  const t = useTranslations();
  const router = useRouter();
  const { utilisateur, deconnecter } = useSession();

  useEffect(() => {
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && onFermer();
    addEventListener('keydown', echap);
    return () => removeEventListener('keydown', echap);
  }, [onFermer]);

  if (!utilisateur) return null;
  const aller = (chemin: string) => {
    onFermer();
    router.push(chemin);
  };
  const detail = [utilisateur.metier, utilisateur.division, utilisateur.region]
    .filter(Boolean)
    .join(' · ');

  // Hors de l'en-tête : son backdrop-filter piégerait la fenêtre (position fixe)
  return createPortal(
    <div className="modal" id="modal" role="presentation" onClick={onFermer}>
      <div
        className="mpanel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mTitle"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="phead">
          <h3 id="mTitle">{t('mon_profil')}</h3>
          <button
            className="x"
            id="mClose"
            type="button"
            onClick={onFermer}
            autoFocus
          >
            {t('fermer')}
          </button>
        </div>
        <div id="mBody">
          <div className="mtabs">
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <span
                className="av"
                style={{ width: 44, height: 44, fontSize: 18 }}
                aria-hidden="true"
              >
                {(utilisateur.nom.trim()[0] ?? 'C').toUpperCase()}
              </span>
              <div>
                <b style={{ fontSize: 16 }}>{utilisateur.nom}</b>
                {detail && <div className="note">{detail}</div>}
                <div className="note">{utilisateur.email}</div>
              </div>
            </div>
            <section>
              <h4>{t('pf_langue')}</h4>
              <div style={{ justifySelf: 'start' }}>
                <ChoixLangue />
              </div>
            </section>
            <section>
              <h4>{t('theme')}</h4>
              <div style={{ justifySelf: 'start' }}>
                <ChoixTheme />
              </div>
            </section>
            <section>
              <h4>{t('visite_guidee')}</h4>
              <button
                className="btn ghost sm"
                id="tourAgain"
                type="button"
                style={{ justifySelf: 'start' }}
                onClick={() => {
                  onFermer();
                  onVisite();
                }}
              >
                {t('pf_revoir_visite')}
              </button>
            </section>
            <section>
              <h4>{t('pf_profil_metier')}</h4>
              <button
                className="btn ghost sm"
                id="pfTrends"
                type="button"
                style={{ justifySelf: 'start' }}
                onClick={() => aller('/onboarding')}
              >
                {t('pf_modifier_profil')}
              </button>
            </section>
            <section>
              <h4>{t('pf_changer_mdp')}</h4>
              <ChangerMotDePasse />
            </section>
            <section>
              <h4>{t('pf_mes_decisions')}</h4>
              <button
                className="btn ghost sm"
                id="pfHist"
                type="button"
                style={{ justifySelf: 'start' }}
                onClick={() => aller('/historique')}
              >
                {t('pf_voir_historique')}
              </button>
            </section>
            <section>
              <button
                className="lnk"
                id="pfOut"
                type="button"
                style={{ justifySelf: 'start' }}
                onClick={async () => {
                  onFermer();
                  await deconnecter();
                  router.replace('/');
                }}
              >
                {t('se_deconnecter')}
              </button>
            </section>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
