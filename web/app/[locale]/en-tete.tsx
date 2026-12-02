'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { useEffect, useRef } from 'react';
import { initiales, pagePublique, useSession } from '@/lib/session';
import { Comete } from './logo';
import { ChoixLangue } from './choix-langue';
import { NavEtapes } from './nav-etapes';

// Demande à la visite guidée de (re)démarrer (US-37) ; écoutée par <VisiteGuidee>
export const EVENEMENT_VISITE = 'sillage:visite';

// En-tête de la maquette finale : les étapes, la mention de démonstration, et ce
// qui n'est pas sur le chemin de démo dans « Plus ». Renvoie à l'accueil toute
// personne non connectée (US-03).
export function EnTete() {
  const t = useTranslations();
  const { utilisateur, pret, deconnecter } = useSession();
  const chemin = usePathname();
  const router = useRouter();
  const plus = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (pret && !utilisateur && !pagePublique(chemin)) router.replace('/');
  }, [pret, utilisateur, chemin, router]);

  // US-07 : la langue choisie est gardée dans le compte, retrouvée à la reconnexion
  const locale = useLocale();
  const langueCompte = utilisateur?.langue;
  useEffect(() => {
    if (
      langueCompte &&
      (langueCompte === 'fr' || langueCompte === 'en') &&
      langueCompte !== locale
    ) {
      router.replace(chemin, { locale: langueCompte });
    }
  }, [langueCompte, locale, chemin, router]);

  // Le menu « Plus » se ferme d'un clic à côté, d'Échap ou en changeant de page (US-64)
  useEffect(() => {
    const d = plus.current;
    if (d) d.open = false;
  }, [chemin]);
  useEffect(() => {
    const fermer = (e: Event) => {
      const d = plus.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent) {
        if (e.key === 'Escape') d.open = false;
      } else if (!d.contains(e.target as Node)) d.open = false;
    };
    document.addEventListener('pointerdown', fermer);
    document.addEventListener('keydown', fermer);
    return () => {
      document.removeEventListener('pointerdown', fermer);
      document.removeEventListener('keydown', fermer);
    };
  }, []);

  if (!utilisateur) return null;

  return (
    <header className="top gutter">
      <div className="top-in">
        <Link
          href="/tendances"
          className="logo"
          aria-label={t('tendances_sillage')}
        >
          <Comete />
          Sillage
        </Link>
        <NavEtapes />
        <span className="chip off simchip" title={t('demo_titre')}>
          {t('demo_donnees_fictives')}
        </span>
        <details className="more" ref={plus}>
          <summary>
            {t('plus')} <span aria-hidden="true">▾</span>
          </summary>
          <div className="more-p">
            <Link href="/donnees" className="srcnav" title={t('sources_titre')}>
              {t('sources')}
            </Link>
            <button
              className="tourbtn"
              type="button"
              title={t('visite_rejouer')}
              onClick={() => {
                if (plus.current) plus.current.open = false;
                window.dispatchEvent(new Event(EVENEMENT_VISITE));
              }}
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M8 5v14l11-7z" />
              </svg>
              {t('visite_guidee')}
            </button>
            <Link href="/historique" className="srcnav">
              {t('historique')}
            </Link>
            <ChoixLangue />
            <Link href="/profil" className="prof" title={t('mon_profil')}>
              <span className="av" aria-hidden="true">
                {initiales(utilisateur.nom)}
              </span>
              <span className="who">
                {utilisateur.nom}
                {utilisateur.metier ? ` · ${utilisateur.metier}` : ''}
              </span>
            </Link>
            <button
              className="btn sm ghost"
              type="button"
              onClick={async () => {
                await deconnecter();
                router.replace('/');
              }}
            >
              {t('se_deconnecter')}
            </button>
          </div>
        </details>
      </div>
    </header>
  );
}

// Contenu des pages privées : rien tant que la session n'est pas confirmée
export function Garde({ children }: { children: React.ReactNode }) {
  const t = useTranslations();
  const { utilisateur, pret } = useSession();
  const chemin = usePathname();
  if (pagePublique(chemin)) return <>{children}</>;
  if (!pret || !utilisateur)
    return <p className="note view">{t('chargement')}</p>;
  return <>{children}</>;
}
