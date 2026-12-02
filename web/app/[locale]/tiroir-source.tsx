'use client';

import { useTranslations } from 'next-intl';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { FicheSource } from '@/lib/fiche-source';

const Contexte = createContext<(f: FicheSource) => void>(() => {});

// Ouvre le tiroir « Source » depuis n'importe quel écran
export const useOuvrirSource = () => useContext(Contexte);

// Le tiroir « Source » de la maquette finale (#drawer), partagé par tous les
// écrans : il glisse depuis la droite et se ferme par « Fermer » ou Échap
export function TiroirSource({ children }: { children: ReactNode }) {
  const t = useTranslations();
  const [fiche, setFiche] = useState<FicheSource | null>(null);
  const fermer = useRef<HTMLButtonElement>(null);
  const ouvrir = useCallback((f: FicheSource) => {
    setFiche(f);
    requestAnimationFrame(() => fermer.current?.focus());
  }, []);

  useEffect(() => {
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && setFiche(null);
    // Un clic ailleurs le ferme, sauf sur un bouton de source (US-64)
    const dehors = (e: MouseEvent) => {
      const el = e.target as Element;
      if (!el.closest('#drawer') && !el.closest('.src, [data-src]'))
        setFiche(null);
    };
    addEventListener('keydown', echap);
    addEventListener('click', dehors, true);
    return () => {
      removeEventListener('keydown', echap);
      removeEventListener('click', dehors, true);
    };
  }, []);

  const aVenir = t('a_venir');
  return (
    <Contexte.Provider value={ouvrir}>
      {children}
      <aside
        className={`drawer${fiche ? ' on' : ''}`}
        id="drawer"
        aria-label={t('src_source')}
        aria-hidden={!fiche}
      >
        <button
          className="x"
          id="dClose"
          ref={fermer}
          onClick={() => setFiche(null)}
        >
          {t('fermer')}
        </button>
        <div className="eyebrow">{t('src_source')}</div>
        <h3 id="dTitle" style={{ fontSize: 20 }}>
          {fiche?.titre}
        </h3>
        {fiche && (
          <dl id="dBody">
            <div className="sx-h">
              <span className="chip off">{fiche.type}</span>
              <span className="note">
                {fiche.maj
                  ? t('src_derniere_donnee', { date: fiche.maj })
                  : aVenir}
              </span>
              {fiche.verifiee !== null && (
                <span className={`chip ${fiche.verifiee ? 'go' : 'wait'}`}>
                  {t(fiche.verifiee ? 'ag_verifiee' : 'ag_non_verifiee')}
                </span>
              )}
            </div>
            <div className="sx-rel">
              <span>{t('src_fiabilite')}</span>
              <b>
                {fiche.fiabilite === null ? aVenir : `${fiche.fiabilite} %`}
              </b>
              <i>
                <em style={{ width: `${fiche.fiabilite ?? 0}%` }} />
              </i>
            </div>
            {fiche.lignes.length > 0 && (
              <dl className="sx-dl">
                {fiche.lignes.map(([a, b]) => (
                  <div key={a} style={{ display: 'contents' }}>
                    <dt>{a}</dt>
                    <dd>{b}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div>
              <div className="eyebrow" style={{ marginBottom: 6 }}>
                {t('src_ce_que_dit')}
              </div>
              <blockquote className="sx-q">
                {fiche.extrait ?? aVenir}
              </blockquote>
            </div>
            <div>
              <div className="eyebrow" style={{ marginBottom: 6 }}>
                {t('src_documents')}
              </div>
              {fiche.documents.length ? (
                <ul className="sx-docs">
                  {fiche.documents.map((d) => (
                    <li key={d.url}>
                      <a href={d.url} target="_blank" rel="noopener noreferrer">
                        <b>{d.titre}</b>
                        <span>{d.editeur}</span>
                        <i aria-hidden="true">↗</i>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="note" style={{ margin: 0 }}>
                  {aVenir}
                </p>
              )}
            </div>
            <div>
              <div className="eyebrow" style={{ marginBottom: 6 }}>
                {t('src_methode')}
              </div>
              <p style={{ margin: 0, fontSize: 14 }}>
                {fiche.methode ?? aVenir}
              </p>
            </div>
          </dl>
        )}
        <p className="note" id="dNote">
          {t('src_note')}
        </p>
      </aside>
    </Contexte.Provider>
  );
}
