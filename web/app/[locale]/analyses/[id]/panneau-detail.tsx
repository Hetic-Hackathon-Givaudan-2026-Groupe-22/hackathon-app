'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import type { Source } from '@/lib/analyse';
import { cleAgent, type CarteAgent, type Chiffre } from '@/lib/cartes-agents';
import { formatDate } from '@/lib/format';
import { useTd } from '@/lib/traduction';
import { RobotAgent } from './robot-agent';

// Ce que le panneau montre : un agent, placé sur un chiffre ou un message
export type CibleDetail = {
  agent: string;
  // Index du chiffre (0 = chiffre clé) ou tour du message à mettre en évidence
  chiffre?: number;
  tour?: number;
};

// Attribut des éléments qui ouvrent le panneau : un clic dessus ne le ferme pas
export const OUVRE_DETAIL = { 'data-detail': '' };

// US-73 : un seul panneau de détail, à droite, sans assombrir la page ; il
// s'ouvre sur le chiffre cliqué, montre une source au même endroit avec
// « Revenir au détail », et se ferme d'un clic ailleurs ou d'Échap (US-64).
// Chaque message a sa source ou dit « Sans source » (US-36), et tient en trois
// lignes avec « Lire la suite » (US-50).
export function PanneauDetail({
  cartes,
  tendance,
  cible,
  onCible,
}: {
  cartes: CarteAgent[];
  tendance: string;
  cible: CibleDetail | null;
  onCible: (c: CibleDetail | null) => void;
}) {
  const t = useTranslations();
  const td = useTd();
  const locale = useLocale();
  const panneau = useRef<HTMLDivElement>(null);
  const corps = useRef<HTMLDivElement>(null);
  // La source ouverte, pour le détail où elle a été ouverte seulement : un
  // nouveau détail repart du détail, pas d'une source
  const [vueSource, setVueSource] = useState<{
    pour: CibleDetail | null;
    source: Source;
  } | null>(null);
  const source = vueSource?.pour === cible ? vueSource.source : null;
  const setSource = (s: Source | null) =>
    setVueSource(s ? { pour: cible, source: s } : null);
  const [deplies, setDeplies] = useState<Set<number>>(new Set());

  const i = cible ? cartes.findIndex((c) => c.nom === cible.agent) : -1;
  const carte = i >= 0 ? cartes[i] : null;

  // Placé sur le chiffre ou le message demandé, mis en évidence
  useEffect(() => {
    if (!cible || source) return;
    const sel =
      cible.chiffre != null
        ? `[data-k="${cible.chiffre}"]`
        : cible.tour != null
          ? `[data-tour="${cible.tour}"]`
          : null;
    const el = sel ? corps.current?.querySelector(sel) : null;
    if (!el) {
      corps.current?.scrollTo({ top: 0 });
      return;
    }
    el.scrollIntoView({ block: 'center' });
    el.classList.add('flash');
    const minuteur = setTimeout(() => el.classList.remove('flash'), 1600);
    return () => clearTimeout(minuteur);
  }, [cible, source]);

  // Un clic ailleurs ou Échap le ferme ; la page reste utilisable
  useEffect(() => {
    if (!cible) return;
    const dehors = (e: PointerEvent) => {
      const el = e.target as Element;
      if (panneau.current?.contains(el) || el.closest('[data-detail]')) return;
      onCible(null);
    };
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && onCible(null);
    document.addEventListener('pointerdown', dehors);
    document.addEventListener('keydown', echap);
    return () => {
      document.removeEventListener('pointerdown', dehors);
      document.removeEventListener('keydown', echap);
    };
  }, [cible, onCible]);

  if (!carte) return null;

  const valeur = (c: Chiffre) =>
    c.valeur === null
      ? td('À venir')
      : c.traduire === 'cle'
        ? t(c.valeur as 'vd_suivre')
        : c.traduire === 'td'
          ? td(c.valeur)
          : c.valeur;

  // US-86 : une source qui a une adresse s'ouvre ; sinon sa fiche s'affiche
  const boutonsSources = (sources: Source[], n = 0) =>
    sources.length === 0 ? (
      <span className="chip off">{t('ag_sans_source')}</span>
    ) : (
      sources.map((s, k) =>
        s.url ? (
          <a
            key={`${n}-${s.editeur}-${k}`}
            className="src"
            href={s.url}
            target="_blank"
            rel="noreferrer"
            title={s.titre}
          >
            {s.editeur} ↗
          </a>
        ) : (
          <button
            key={`${n}-${s.editeur}-${k}`}
            type="button"
            className="src"
            onClick={() => setSource(s)}
          >
            {t('ag_voir_la_source')} · {s.editeur}
          </button>
        ),
      )
    );

  const aller = (k: number) => onCible({ agent: cartes[k].nom });
  // Clé des textes de l'agent (« Son travail » de la maquette)
  const cle = cleAgent(carte.nom);
  const texte = (k: 'recu' | 'fait' | 'passe' | 'facteurs') => {
    const id = `agt_${cle}_${k}` as 'agt_veilleur_recu';
    return t.has(id) ? t(id) : null;
  };

  return (
    <div className="modal" id="agModal">
      <div
        className="mpanel agp"
        role="dialog"
        aria-labelledby="agpT"
        ref={panneau}
      >
        <div className="agp-h">
          <button
            className="btn ghost sm"
            type="button"
            disabled={i === 0}
            onClick={() => aller(i - 1)}
          >
            ‹ {t('ag_precedent')}
          </button>
          <span className="t" id="agpT">
            {t('ag_n_sur', { n: i + 1, total: cartes.length, tendance })}
          </span>
          <button
            className="btn ghost sm"
            type="button"
            disabled={i === cartes.length - 1}
            onClick={() => aller(i + 1)}
          >
            {t('ag_suivant')} ›
          </button>
          <button className="x" type="button" onClick={() => onCible(null)}>
            {t('fermer')}
          </button>
        </div>
        <div className="agp-g">
          <div
            className="agp-stage"
            data-mood="dance"
            style={{ '--ac': carte.teinte } as React.CSSProperties}
          >
            <div className="ttl">
              <b>{td(carte.nom)}</b>
              <span>
                {t.has(`agr_${cle}` as 'agr_veilleur')
                  ? t(`agr_${cle}` as 'agr_veilleur')
                  : td(carte.role)}
              </span>
            </div>
            <RobotAgent nom={carte.nom} teinte={carte.teinte} solo />
            <div className="notes" style={{ display: 'block' }}>
              <span>♪</span>
              <span>✦</span>
              <span>♫</span>
            </div>
            {/* US-84 : ce que l'agent a vérifié */}
            <div className="mood">
              {t.has(`agv_${cle}` as 'agv_veilleur')
                ? t(`agv_${cle}` as 'agv_veilleur')
                : t('ag_passe_dossier')}
            </div>
          </div>
          <div className="agp-body" ref={corps}>
            {source ? (
              <div className="agp-sec">
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => setSource(null)}
                >
                  ‹ {t('ag_revenir_detail')}
                </button>
                <span className="eyebrow">{t('ag_source')}</span>
                <div className="kfig">
                  <span className="kv" style={{ fontSize: 20 }}>
                    {source.editeur}
                  </span>
                  <span className="kl">
                    {t('ag_derniere_donnee', {
                      date: /^\d{4}-\d{2}-\d{2}/.test(source.date)
                        ? formatDate(source.date, locale)
                        : source.date,
                    })}
                  </span>
                  <p>
                    <b>{t('ag_extrait')}</b> {source.titre}
                  </p>
                  <span className={`chip ${source.verifiee ? 'go' : 'wait'}`}>
                    {t(source.verifiee ? 'ag_verifiee' : 'ag_non_verifiee')}
                  </span>
                  {source.url && (
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noreferrer"
                      className="lnk"
                    >
                      {t('ag_ouvrir_source')} ↗
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* US-86 : les chiffres clés en tête */}
                <div className="agp-sec">
                  <span className="eyebrow">{t('ag_chiffres_cles')}</span>
                  <div className="agp-kpis">
                    {[carte.principal, ...carte.secondaires].map((c, k) => (
                      <div className="kfig" key={k} data-k={k}>
                        <span className="kv" title={c.raison}>
                          {valeur(c)}
                        </span>
                        <span className="kl">
                          {t(c.libelle as 'ag_score', c.params as never)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                {/* US-84 : ce que l'agent mesure, et sur quoi */}
                {texte('fait') && (
                  <div className="agp-sec">
                    <span className="eyebrow">{t('ag_ce_quil_fait')}</span>
                    <p className="agp-txt">{texte('fait')}</p>
                    {texte('facteurs') && (
                      <>
                        <span className="eyebrow">{t('ag_facteurs')}</span>
                        <ul className="agp-fact">
                          {texte('facteurs')!
                            .split(' · ')
                            .map((f) => (
                              <li key={f}>{f}</li>
                            ))}
                        </ul>
                      </>
                    )}
                  </div>
                )}
                {/* US-86 : chaque argument est un fait, avec le chiffre qui
                    l'appuie et ses sources ; plus de chronologie des tours */}
                <div className="agp-sec">
                  <span className="eyebrow">{t('ag_arguments')}</span>
                  {carte.messages.length === 0 && (
                    <p className="note">{td('À venir')}</p>
                  )}
                  {carte.messages.map((m, k) => {
                    const ouvert = deplies.has(m.tour);
                    const appuis = [
                      carte.principal,
                      ...carte.secondaires,
                    ].filter((c) => c.tour === m.tour && c.valeur !== null);
                    return (
                      <div className="agp-arg" key={m.tour} data-tour={m.tour}>
                        {appuis.length > 0 && (
                          <div className="agp-appuis">
                            {appuis.map((c, j) => (
                              <span key={j} className="chip off">
                                <b>{valeur(c)}</b>{' '}
                                {t(c.libelle as 'ag_score', c.params as never)}
                              </span>
                            ))}
                          </div>
                        )}
                        <p className={ouvert ? undefined : 'clamp3'}>
                          {m.contenu}
                        </p>
                        {m.contenu.length > 180 && (
                          <button
                            type="button"
                            className="lnk"
                            onClick={() =>
                              setDeplies((d) => {
                                const n = new Set(d);
                                if (n.has(m.tour)) n.delete(m.tour);
                                else n.add(m.tour);
                                return n;
                              })
                            }
                          >
                            {ouvert ? t('masquer') : t('ag_lire_la_suite')}
                          </button>
                        )}
                        <div
                          style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}
                        >
                          {boutonsSources(m.sources, k)}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {carte.conclusion && (
                  <div className="agp-sec">
                    <span className="eyebrow">{t('ag_sa_conclusion')}</span>
                    <div className="agp-concl">{carte.conclusion}</div>
                    {texte('passe') && (
                      <span className="agp-hand">{texte('passe')}</span>
                    )}
                  </div>
                )}
                <span className="note">{t('genere_par_ia')}</span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
