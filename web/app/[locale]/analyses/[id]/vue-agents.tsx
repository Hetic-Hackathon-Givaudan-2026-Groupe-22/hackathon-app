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
import { cleAgent } from '@/lib/cartes-agents';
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
  const ouvrir = (agent: string) => setCible({ agent });
  // Le rôle précis de l'agent (US-84), sinon celui que donne l'analyse
  const roleAgent = (c: { nom: string; role: string }) => {
    const cle = `agr_${cleAgent(c.nom)}` as 'agr_veilleur';
    return t.has(cle) ? t(cle) : td(c.role);
  };
  // Les chiffres du bilan, pris dans les cartes
  const bilan = (['Veilleur', 'Historien', 'Sceptique', 'Acheteur'] as const)
    .map((nom) => cartes.find((c) => c.nom === nom))
    .filter((c) => c !== undefined);

  return (
    <>
      <div className="head">
        <div>
          <div className="eyebrow" id="agEye">
            {t('analyse')} · {td(analyse.perimetre.tendance.nom)}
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
          {/* US-79 : les messages des agents viennent de la Data, en français */}
          {locale !== 'fr' && <p className="note">{t('ag_contenu_fr')}</p>}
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
          {/* US-87 : le bilan se lit, il n'ouvre rien */}
          <div className="rb-k">
            {bilan.map((c) => (
              <div key={c.nom}>
                <b title={c.principal.raison}>{valeur(c.principal)}</b>
                <span>{libelle(c.principal)}</span>
              </div>
            ))}
          </div>
          <div className="rb-r">
            <b>{t('vd_reserve_sceptique')}</b>
            <span>
              {premierePhrase(v.reserve ?? sceptique?.contenu ?? '') ||
                td('À venir')}
            </span>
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
              className={`agcard fixe${etat === 'en_attente' ? ' pend' : ''}`}
              data-ag={i}
              style={{ '--ac': c.teinte } as React.CSSProperties}
            >
              <div className="h">
                <RobotAgent nom={c.nom} teinte={c.teinte} />
                <div className="nm">
                  <b>
                    {i + 1}. {td(c.nom)}
                  </b>
                  <span className="rl">{roleAgent(c)}</span>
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
                  <div className="kbig fixe">
                    <b title={c.principal.raison}>{valeur(c.principal)}</b>
                    <span>{libelle(c.principal)}</span>
                  </div>
                  {c.conclusion && <p className="concl1">{c.conclusion}</p>}
                  <div className="ksm">
                    {c.secondaires.map((s, k) => (
                      <div key={k}>
                        <b title={s.raison}>{valeur(s)}</b>
                        <span>{libelle(s)}</span>
                      </div>
                    ))}
                  </div>
                  {/* US-85, US-87 : le seul accès au détail de l'agent */}
                  <button
                    type="button"
                    className="more"
                    {...OUVRE_DETAIL}
                    onClick={() => ouvrir(c.nom)}
                  >
                    {t('ag_voir_detail')} ›
                  </button>
                </>
              ) : (
                <p className="concl1 note">{roleAgent(c)}…</p>
              )}
            </div>
          );
        })}
      </div>

      <div className="foot">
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
        tendance={td(analyse.perimetre.tendance.nom)}
        cible={cible}
        onCible={setCible}
      />
    </>
  );
}
