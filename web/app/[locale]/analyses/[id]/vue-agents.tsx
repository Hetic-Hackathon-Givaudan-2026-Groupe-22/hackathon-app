'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Link } from '@/i18n/navigation';
import type { Analyse } from '@/lib/analyse';
import type { TendanceResume } from '@/lib/api';
import { useMaquette } from '@/lib/use-maquette';
import { cartesAgents, type Chiffre } from '@/lib/cartes-agents';
import { decisionProposee } from '@/lib/decision';
import { formatChrono, formatDateHeure } from '@/lib/format';
import { premierePhrase, sourcesIndependantes } from '@/lib/regle';
import { useTd } from '@/lib/traduction';
import { FIABILITE } from '@/lib/verdict';
import { RobotAgent } from './robot-agent';
import {
  OUVRE_DETAIL,
  PanneauDetail,
  type CibleDetail,
} from './panneau-detail';

// Temps de travail de chaque agent, mesuré ici pendant l'analyse (US-53) :
// l'API dit qui travaille, pas depuis quand
function useChronos(analyse: Analyse) {
  const debuts = useRef(new Map<string, number>());
  const fins = useRef(new Map<string, number>());
  const [, rafraichir] = useState(0);
  useEffect(() => {
    const maintenant = performance.now();
    for (const a of analyse.agents) {
      if (a.statut !== 'en_attente' && !debuts.current.has(a.nom))
        debuts.current.set(
          a.nom,
          a.statut === 'termine' && analyse.statut !== 'en_cours'
            ? NaN
            : maintenant,
        );
      if (a.statut === 'termine' && !fins.current.has(a.nom))
        fins.current.set(a.nom, maintenant);
    }
  }, [analyse]);
  useEffect(() => {
    if (analyse.statut !== 'en_cours') return;
    const t = setInterval(() => rafraichir((n) => n + 1), 250);
    return () => clearInterval(t);
  }, [analyse.statut]);
  return (nom: string): number | null => {
    const d = debuts.current.get(nom);
    if (d === undefined || Number.isNaN(d)) return null;
    return (fins.current.get(nom) ?? performance.now()) - d;
  };
}

// Étape 2 · Analyse de la maquette finale : le bilan, puis une carte chiffrée
// par agent dans l'ordre du dossier (US-38, US-39) ; un chiffre ouvre le
// panneau de détail (US-73). La salle animée des agents est retirée.
export function VueAgents({
  analyse,
  resume,
}: {
  analyse: Analyse;
  resume: TendanceResume | null | undefined;
}) {
  const t = useTranslations();
  const td = useTd();
  const locale = useLocale();
  const [cible, setCible] = useState<CibleDetail | null>(null);
  const chrono = useChronos(analyse);
  const terminee = analyse.statut === 'terminee';
  const maquette = useMaquette().get(analyse.perimetre.tendance.slug);
  const cartes = cartesAgents(analyse, resume, locale, maquette);
  const v = analyse.verdict;
  const messages = analyse.messages ?? [];
  const nbSources = sourcesIndependantes(messages).length;
  const sceptique = [...messages]
    .reverse()
    .find((m) => m.agent === 'Sceptique');

  const valeur = (c: Chiffre) =>
    c.valeur === null
      ? td('À venir')
      : c.traduire === 'cle'
        ? t(c.valeur as 'vd_suivre')
        : c.traduire === 'td'
          ? td(c.valeur)
          : c.valeur;
  const libelle = (c: Chiffre) => t(c.libelle as 'ag_score', c.params as never);
  const ouvrir = (agent: string, chiffre?: number) =>
    setCible({ agent, chiffre });
  // Les chiffres du bilan, pris dans les cartes
  const bilan = (['Veilleur', 'Historien', 'Sceptique', 'Acheteur'] as const)
    .map((nom) => cartes.find((c) => c.nom === nom))
    .filter((c) => c !== undefined);

  return (
    <>
      <div className="head">
        <div>
          <div className="eyebrow" id="agEye">
            {t('analyse')} · {analyse.perimetre.tendance.nom}
            {analyse.perimetre.marche && ` · ${analyse.perimetre.marche}`}
            {/* Ce qui est simulé ou pré-calculé est dit (US-43, ADR 0019) */}
            {analyse.mode === 'dummy'
              ? ` · ${t('analyse_simulee')}`
              : analyse.provenance === 'copie' ||
                  analyse.provenance === 'precalculee'
                ? ` · ${t('reponse_precalculee')}`
                : analyse.provenance === 'calculee'
                  ? ` · ${t('generee_en_direct')}`
                  : ''}
          </div>
          <h2 className="t">{t('ag_titre')}</h2>
          <p className="lede">{t('ag_lede', { n: cartes.length })}</p>
        </div>
        <div
          style={{
            display: 'flex',
            gap: 10,
            alignItems: 'center',
            flexWrap: 'wrap',
          }}
        >
          <span className={`chip ${terminee ? 'go' : 'wait'}`} id="agStatus">
            {terminee
              ? t('ag_terminee_le', {
                  date: formatDateHeure(analyse.demarreeLe, locale),
                  n: cartes.length,
                })
              : td('Analyse en cours')}
          </span>
        </div>
      </div>

      {terminee && v && (
        <div className="recapbar" id="recapBar">
          <div className="rb-v">
            <span className="eyebrow">{t('ag_bilan')}</span>
            <b>{t(`vd_${decisionProposee(v)}` as const)}</b>
            <span>
              {t('ag_bilan_score', {
                score: v.score,
                fiabilite: td(FIABILITE[v.fiabilite].libelle).toLowerCase(),
                n: nbSources,
              })}
            </span>
          </div>
          <div className="rb-k">
            {bilan.map((c) => (
              <button
                key={c.nom}
                type="button"
                {...OUVRE_DETAIL}
                onClick={() => ouvrir(c.nom, 0)}
              >
                <b title={c.principal.raison}>{valeur(c.principal)}</b>
                <span>{libelle(c.principal)}</span>
              </button>
            ))}
          </div>
          <div className="rb-r">
            <b>{t('vd_reserve_sceptique')}</b>
            <span>
              {premierePhrase(v.reserve ?? sceptique?.contenu ?? '') ||
                td('À venir')}
            </span>
            <Link href={`/analyses/${analyse.id}/verdict`} className="btn sm">
              {t('ag_aller_verdict')} ›
            </Link>
          </div>
        </div>
      )}

      <div className="eyebrow" style={{ margin: '20px 0 8px' }}>
        {t('ag_ordre', { n: cartes.length })}
      </div>
      <div className="agrid" id="feed" aria-live="polite">
        {cartes.map((c, i) => {
          const etat = analyse.agents[i]?.statut ?? 'termine';
          const ms = chrono(c.nom);
          return (
            <div
              key={c.nom}
              className={`agcard${etat === 'en_attente' ? ' pend' : ''}`}
              data-ag={i}
              role="button"
              tabIndex={0}
              {...OUVRE_DETAIL}
              style={{ '--ac': c.teinte } as React.CSSProperties}
              onClick={() => ouvrir(c.nom)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  ouvrir(c.nom);
                }
              }}
            >
              <div className="h">
                <RobotAgent nom={c.nom} teinte={c.teinte} />
                <div className="nm">
                  <b>
                    {i + 1}. {c.nom}
                  </b>
                  <span className="rl">{td(c.role)}</span>
                  {ms !== null && (
                    <em className="mono" title={t('ag_temps_travail')}>
                      {formatChrono(ms)}
                    </em>
                  )}
                </div>
                {etat !== 'termine' && (
                  <span
                    className={`chip ${etat === 'en_cours' ? 'wait' : 'off'}`}
                  >
                    {t(etat === 'en_cours' ? 'ag_travaille' : 'ag_attend')}
                  </span>
                )}
              </div>
              {etat === 'termine' || terminee ? (
                <>
                  <button
                    className="kbig"
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      ouvrir(c.nom, 0);
                    }}
                  >
                    <b title={c.principal.raison}>{valeur(c.principal)}</b>
                    <span>{libelle(c.principal)}</span>
                  </button>
                  {c.conclusion && <p className="concl1">{c.conclusion}</p>}
                  <div className="ksm">
                    {c.secondaires.map((s, k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          ouvrir(c.nom, k + 1);
                        }}
                      >
                        <b title={s.raison}>{valeur(s)}</b>
                        <span>{libelle(s)}</span>
                      </button>
                    ))}
                  </div>
                  <span className="more">{t('ag_voir_detail')} ›</span>
                </>
              ) : (
                <p className="concl1 note">{td(c.role)}…</p>
              )}
            </div>
          );
        })}
      </div>

      <div className="foot">
        <Link href={`/analyses/${analyse.id}/verdict`} className="btn ghost">
          {t('ag_aller_verdict')}
        </Link>
        {terminee ? (
          <Link
            href={`/analyses/${analyse.id}/constellation`}
            className="btn"
            id="toConst"
          >
            {t('etape_traduction')} <span aria-hidden="true">›</span>
          </Link>
        ) : (
          <button type="button" className="btn" disabled>
            {t('etape_traduction')} <span aria-hidden="true">›</span>
          </button>
        )}
      </div>

      <PanneauDetail
        cartes={cartes}
        tendance={analyse.perimetre.tendance.nom}
        cible={cible}
        onCible={setCible}
      />
    </>
  );
}
