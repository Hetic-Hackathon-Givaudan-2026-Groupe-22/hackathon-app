'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { Link } from '@/i18n/navigation';
import { apiPost, type TendanceResume } from '@/lib/api';
import type { Analyse, Message } from '@/lib/analyse';
import { mouvementReduit } from '@/lib/canvas-anime';
import {
  decisionPrise,
  decisionProposee,
  DECISIONS,
  type Decision,
} from '@/lib/decision';
import { condenser, etinceler } from '@/lib/effets';
import { couleurFamille } from '@/lib/famille';
import { formatDateHeure } from '@/lib/format';
import {
  critereRempli,
  criteres,
  etiquetteScore,
  premierePhrase,
  regle,
  SEUIL_DURABLE,
  sourcesIndependantes,
} from '@/lib/regle';
import { useTd } from '@/lib/traduction';
import { CLE_DECISION, entreesRegle, raison } from '@/lib/maquette';
import { useMaquette } from '@/lib/use-maquette';
import { FIABILITE } from '@/lib/verdict';
import { cartesAgents } from '@/lib/cartes-agents';
import {
  OUVRE_DETAIL,
  PanneauDetail,
  type CibleDetail,
} from './panneau-detail';
import { HistoriqueVerdict } from './historique-verdict';

// Libellés et couleurs de la maquette finale
const LIBELLE = {
  suivre: 'vd_suivre',
  surveiller: 'vd_surveiller',
  ignorer: 'vd_ignorer',
} as const;
const COULEUR: Record<Decision, string> = {
  suivre: '#FFC93C',
  surveiller: '#D9DADC',
  ignorer: '#55585F',
};
// Puces « Qu'est-ce qui vous a aidé à choisir ? », selon la décision
const PUCES: Record<Decision, string[]> = {
  suivre: [
    'Produits en rayon',
    'Nombre de pays',
    'Hausse du prix matière',
    'Score au-dessus du seuil',
    'Demande des clients',
  ],
  surveiller: [
    'Une 2e source',
    'Plus de pics détectés',
    'Un pays européen',
    'Le score qui monte',
    'La réserve du Sceptique',
  ],
  ignorer: [
    'Une seule source',
    'Profil de buzz',
    'Peu de produits',
    'Prix stable',
    'Hors de ma région',
  ],
};

// Étape 4 · Verdict de la maquette finale : la conclusion des agents (US-33),
// la règle de décision (US-75), le score expliqué (US-34, US-35, US-44), puis
// Suivre, Surveiller ou Ne pas suivre et la suite adaptée (US-70)
export function VueVerdict({
  analyse,
  resume,
  onMaj,
}: {
  analyse: Analyse;
  resume: TendanceResume | null | undefined;
  onMaj: (a: Analyse) => void;
}) {
  const t = useTranslations();
  const td = useTd();
  const locale = useLocale();
  const refFx = useRef<HTMLCanvasElement>(null);
  const refBouton = useRef<HTMLButtonElement>(null);
  const v = analyse.verdict;
  const [choix, setChoix] = useState<Decision>(
    () => (v && decisionPrise(v)) ?? (v ? decisionProposee(v) : 'suivre'),
  );
  const [pourquoi, setPourquoi] = useState<Partial<Record<Decision, boolean>>>(
    {},
  );
  const [puces, setPuces] = useState<string[]>([]);
  const [texte, setTexte] = useState('');
  const [comment, setComment] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [fete, setFete] = useState<'celebrate' | 'settled' | ''>('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [cible, setCible] = useState<CibleDetail | null>(null);
  const setOuvert = (m: Message | null) =>
    setCible(m ? { agent: m.agent, tour: m.tour } : null);
  const [alertes, setAlertes] = useState(false);
  // Chiffres réels de la tendance (contrat maquette v0.4.0), s'il y en a
  const m = useMaquette().get(analyse.perimetre.tendance.slug);

  if (!v) return null;
  const messages = analyse.messages ?? [];
  const prise = decisionPrise(v);
  const proposee = decisionProposee(v);
  const sources = sourcesIndependantes(messages);
  const nbSources = sources.length;
  // La Data compte elle-même ses sources indépendantes quand elle les connaît
  const faible = m ? m.sources.sourceUnique : nbSources < 2;
  const nom = td(analyse.perimetre.tendance.nom);
  const tc = couleurFamille(resume?.famille ?? null);
  const aVenir = td('À venir');
  const variation = analyse.chaine?.prix[0]?.variationPct ?? null;
  // La règle sur les chiffres de la Data ; sans eux, la prévision reste à venir
  const liste = criteres(
    m
      ? entreesRegle(m)
      : {
          score: v.score,
          sources: nbSources,
          pays: resume?.nbPays ?? null,
          maintien: null,
        },
  );
  const r = regle(liste);
  const etiquette = etiquetteScore(v, nbSources);
  const dernier = (agent: string) =>
    [...messages].reverse().find((m) => m.agent === agent) ?? null;
  const premier = (agent: string) =>
    messages.find((m) => m.agent === agent) ?? null;
  const messageDe = (s: { editeur: string }) =>
    messages.find((m) => m.sources.some((x) => x.editeur === s.editeur)) ??
    null;
  const veilleur = premier('Veilleur');
  const sceptique = dernier('Sceptique');
  const stratege = dernier('Stratège');
  const fiab = td(FIABILITE[v.fiabilite].libelle).toLowerCase();

  const valeurCritere = (c: (typeof liste)[number]) =>
    c.valeur === null
      ? aVenir
      : c.cle === 'score'
        ? `${c.valeur}/100`
        : c.cle === 'sources'
          ? t('vd_n_sources', { n: c.valeur })
          : c.cle === 'pays'
            ? t('n_pays', { n: c.valeur })
            : m?.previsionM3.decisionMajoritaire
              ? t(CLE_DECISION[m.previsionM3.decisionMajoritaire])
              : '—';

  // Pourquoi cette option, ou pourquoi pas, tiré des chiffres de l'analyse
  const raisonOption = (o: Decision) => {
    if (o === proposee) return v.raisons[0]?.texte ?? v.explicationFiabilite;
    if (o === 'suivre')
      return v.score < SEUIL_DURABLE
        ? t('vd_pq_suivre_seuil', { score: v.score })
        : t('vd_pq_suivre_buzz');
    if (o === 'surveiller')
      return t('vd_pq_surveiller', { n: r.remplis, a: r.aVenir });
    return t('vd_pq_ignorer', { score: v.score, pays: resume?.nbPays ?? 0 });
  };

  async function decider(d: Decision) {
    setEnvoi(true);
    setErreur(null);
    let maj: Analyse;
    try {
      maj = await apiPost<Analyse>(`/analyses/${analyse.id}/verdict/decision`, {
        decision: d,
        justification:
          [...puces, texte.trim()].filter(Boolean).join(' · ') || undefined,
      });
    } catch (e) {
      setErreur((e as Error).message);
      setEnvoi(false);
      return;
    }
    const fin = () => {
      onMaj(maj);
      setEnvoi(false);
      setPuces([]);
      setTexte('');
    };
    const b = refBouton.current;
    const c = refFx.current;
    if (!b || !c || mouvementReduit()) {
      setFete('settled');
      return fin();
    }
    // La poudre se condense sur le bouton, puis la décision s'installe
    const rect = b.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    condenser(c, cx, cy, 1250, () => {
      setFete('celebrate');
      etinceler(c, cx, cy, 170, 1100);
      setTimeout(() => {
        setFete('settled');
        fin();
      }, 1300);
    });
  }

  const boutonSource = (s: { editeur: string; date: string }, cle: string) => {
    const m = messageDe(s);
    return (
      <button
        key={cle}
        type="button"
        {...OUVRE_DETAIL}
        className="src"
        onClick={() => m && setOuvert(m)}
        disabled={!m}
      >
        {s.editeur}
      </button>
    );
  };

  const libelleBouton =
    fete === 'settled' || prise
      ? t(`vd_fait_${prise ?? choix}` as const)
      : fete === 'celebrate'
        ? t('tendance_validee')
        : t('vd_valider_choix', { decision: t(LIBELLE[choix]) });

  return (
    <div className="narrow">
      <canvas id="fx" ref={refFx} aria-hidden="true" />
      <div id="vbody">
        <div className="eyebrow">{t('moment_decisif')}</div>
        <h2 className="t">
          {t('vd_titre')}{' '}
          <span className="tname" style={{ color: `rgb(${tc})` }}>
            {nom}
          </span>
        </h2>
        <p className="lede">{t('vd_lede')}</p>
        {locale !== 'fr' && <p className="note">{t('ag_contenu_fr')}</p>}

        {/* US-33 : la conclusion des agents, chaque ligne ouvre l'agent */}
        <div className="concl">
          <div className="h">
            <b>{t('vd_conclusion')}</b>
            <span className="ai">{t('genere_par_ia')}</span>
          </div>
          <ul>
            {veilleur && (
              <li
                className="oa"
                {...OUVRE_DETAIL}
                title={t('vd_voir_agent', { agent: td('Veilleur') })}
                onClick={() => setOuvert(veilleur)}
              >
                <b>{td('Veilleur')}</b>
                {premierePhrase(veilleur.contenu)}
              </li>
            )}
            {(v.reserve || sceptique) && (
              <li
                className="oa"
                {...OUVRE_DETAIL}
                title={t('vd_voir_agent', { agent: td('Sceptique') })}
                onClick={() => sceptique && setOuvert(sceptique)}
              >
                <b>{t('vd_reserve_sceptique')}</b>
                {premierePhrase(v.reserve ?? sceptique?.contenu ?? '')}
              </li>
            )}
            <li
              className="oa"
              {...OUVRE_DETAIL}
              title={t('vd_voir_agent', { agent: td('Stratège') })}
              onClick={() => stratege && setOuvert(stratege)}
            >
              <b>{td('Stratège')}</b>
              {t('vd_stratege_propose', {
                decision: t(LIBELLE[proposee]),
                score: v.score,
                fiabilite: fiab,
              })}
            </li>
          </ul>
        </div>

        {/* US-75 : la règle, la même pour toutes les tendances */}
        <div className="rulec">
          <div className="h">
            <b>{t('vd_regle')}</b>
            <span className="note">{t('vd_regle_meme')}</span>
          </div>
          <ul>
            {liste.map((c) => (
              <li
                key={c.cle}
                className={
                  c.valeur === null ? 'na' : critereRempli(c) ? 'ok' : 'ko'
                }
              >
                <i>{c.valeur === null ? '…' : critereRempli(c) ? '✓' : '✕'}</i>
                <span>{t(`vd_critere_${c.cle}` as const)}</span>
                <b>{valeurCritere(c)}</b>
              </li>
            ))}
          </ul>
          <p>
            {t('vd_regle_conclut', {
              n: r.remplis,
              decision: t(LIBELLE[r.conclusion]),
            })}{' '}
            {r.conclusion === proposee ? (
              t('vd_regle_meme_avis')
            ) : (
              <span className="gap">
                {t('vd_regle_ecart', { decision: t(LIBELLE[proposee]) })}
              </span>
            )}
          </p>
          {r.aVenir > 0 && (
            <span className="note">
              {t('vd_regle_a_venir', { n: r.aVenir })}
            </span>
          )}
          <span className="note">{t('vd_regle_seuils')}</span>
        </div>

        <div className="opts" role="group" aria-label={t('choisir_le_verdict')}>
          {DECISIONS.map((o) => (
            <button
              key={o}
              type="button"
              className="opt"
              data-v={o}
              aria-pressed={(prise ?? choix) === o}
              disabled={!!prise}
              onClick={() => {
                setChoix(o);
                setPuces([]);
                setFete('');
              }}
            >
              <div className="h">
                <b>{t(LIBELLE[o])}</b>
                {o === proposee && (
                  <span className="chip go">
                    {t('propose_par_le_stratege')}
                  </span>
                )}
              </div>
              <span className="d">{t(`vd_desc_${o}` as const)}</span>
              <span
                className="owhy"
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  setPourquoi((p) => ({ ...p, [o]: !p[o] }));
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    setPourquoi((p) => ({ ...p, [o]: !p[o] }));
                  }
                }}
              >
                {pourquoi[o]
                  ? t('masquer')
                  : o === proposee
                    ? t('vd_pourquoi_option')
                    : t('vd_pourquoi_pas')}
              </span>
              <span className="why" hidden={!pourquoi[o]}>
                <b>
                  {o === proposee ? t('vd_pourquoi') : t('vd_pourquoi_pas_2')}
                </b>{' '}
                {raisonOption(o)}
              </span>
            </button>
          ))}
        </div>

        <div className="g4">
          {/* US-34, US-35, US-44 : le score, son étiquette et son calcul */}
          <div className="card">
            <div className="sc-top">
              <h3 style={{ margin: 0 }}>{t('score_buzz_ou_durable')}</h3>
              <span
                className={`vlab ${etiquette.chip}`}
                title={t(`vd_etiquette_${etiquette.cle}_aide` as const)}
              >
                {t(`vd_etiquette_${etiquette.cle}` as const)}
              </span>
            </div>
            <div className="howpop" id="howPop" hidden={!comment}>
              <b>{t('vd_comment_titre')}</b>
              <span className="note">{t('vd_comment_note')}</span>
              <table>
                <tbody>
                  {m && (
                    <>
                      <tr>
                        <td>{t('vd_c_classification')}</td>
                        <td>{m.m2.classification ?? '—'}</td>
                      </tr>
                      <tr>
                        <td>{t('vd_c_statut')}</td>
                        <td>
                          {t(
                            m.m2.statut === 'revue_demandee'
                              ? 'vd_statut_revue'
                              : 'vd_statut_exploitable',
                          )}
                        </td>
                      </tr>
                    </>
                  )}
                  <tr>
                    <td>{t('vd_c_duree')}</td>
                    <td>
                      {resume?.dureeMois != null
                        ? t('n_mois', { n: resume.dureeMois })
                        : aVenir}
                    </td>
                  </tr>
                  <tr>
                    <td>{t('vd_c_pays')}</td>
                    <td>{resume?.nbPays ?? aVenir}</td>
                  </tr>
                  {!m && (
                    <>
                      <tr>
                        <td>{t('vd_c_categories')}</td>
                        <td>{aVenir}</td>
                      </tr>
                      <tr>
                        <td>{t('vd_c_lancements')}</td>
                        <td>{aVenir}</td>
                      </tr>
                    </>
                  )}
                  <tr>
                    <td>{t('vd_c_prix')}</td>
                    <td>
                      {variation === null
                        ? aVenir
                        : `${variation >= 0 ? '+' : ''}${variation.toLocaleString(locale)} %`}
                    </td>
                  </tr>
                </tbody>
              </table>
              {faible ? (
                <span style={{ color: 'var(--gold)' }}>
                  {t('vd_comment_faible')}
                </span>
              ) : (
                <span className="note">
                  {t('vd_sources_croisees', { n: nbSources })}
                </span>
              )}
            </div>
            {faible ? (
              <div className="lowrel">
                <b>⚠ {t('vd_fiabilite_faible')}</b>
                <span>
                  {t('vd_fiabilite_faible_detail', { score: v.score })}
                </span>
                {sources[0] && boutonSource(sources[0], 'solo')}
              </div>
            ) : (
              <div className="score">
                {v.score}{' '}
                <span style={{ fontSize: 16, color: 'var(--muted)' }}>
                  / 100
                </span>
              </div>
            )}
            <div className="sc-row">
              <span className="note">
                {t('vd_seuil', { seuil: SEUIL_DURABLE })}
              </span>
              <button
                className="btn ghost sm howb"
                type="button"
                aria-expanded={comment}
                aria-controls="howPop"
                onClick={() => setComment((c) => !c)}
              >
                ⓘ {t('vd_comment_bouton')}
              </button>
            </div>
            <p className="note" style={{ margin: 0 }}>
              {t('calcule_par_le_modele_m2')}
            </p>
          </div>

          <div className="card">
            <h3
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 8,
                alignItems: 'center',
                flexWrap: 'wrap',
              }}
            >
              {t('vd_pourquoi_selon', { decision: t(LIBELLE[proposee]) })}
              <span className="ai">{t('genere_par_ia')}</span>
            </h3>
            <ol className="args">
              {v.raisons.map((ra) => {
                const m = messages.find((x) => x.tour === ra.messageTour);
                return (
                  <li key={ra.messageTour + ra.texte}>
                    <div>
                      <p>{ra.texte}</p>
                      {m?.sources[0] && (
                        <button
                          type="button"
                          {...OUVRE_DETAIL}
                          className="src"
                          onClick={() => setOuvert(m)}
                        >
                          {m.sources[0].editeur}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
            <details className="more">
              <summary>{t('vd_plus_details')}</summary>
              <div>
                <div className="markets">
                  <b style={{ fontSize: 14 }}>
                    {t('marches_suivants_probables')}
                  </b>
                  {resume?.prochains.length ? (
                    resume.prochains.map((p) => (
                      <span key={p.pays} className="chip wait">
                        {td(p.nomPays)}
                      </span>
                    ))
                  ) : m ? (
                    <span
                      className="chip off"
                      title={
                        raison(m, 'diffusion.prochainMarche', locale) ??
                        undefined
                      }
                    >
                      {t('tn_aucun_prochain')}
                    </span>
                  ) : (
                    <span className="chip off">{aVenir}</span>
                  )}
                </div>
                <div className="markets">
                  <b style={{ fontSize: 14 }}>
                    {t('vd_sources_n', { n: nbSources })}
                  </b>
                  {sources.map((s) => boutonSource(s, s.editeur))}
                </div>
                <span className={`chip ${FIABILITE[v.fiabilite].chip}`}>
                  {td(FIABILITE[v.fiabilite].libelle)}
                </span>
                <p className="note" style={{ margin: 0 }}>
                  {v.explicationFiabilite}
                </p>
              </div>
            </details>
          </div>
        </div>

        {/* US-47 : une phrase, avec sa source */}
        {proposee === 'ignorer' && v.raisons[0] && (
          <div className="reserve">
            <b>{t('vd_pourquoi_ecartent')}</b>
            <span>{premierePhrase(v.raisons[0].texte)}</span>
            {(() => {
              const m = messages.find(
                (x) => x.tour === v.raisons[0].messageTour,
              );
              return m?.sources[0] ? (
                <button
                  type="button"
                  {...OUVRE_DETAIL}
                  className="src"
                  onClick={() => setOuvert(m)}
                >
                  {m.sources[0].editeur}
                </button>
              ) : null;
            })()}
          </div>
        )}
      </div>

      {!prise && (
        <div id="whyBox" className="whyb">
          <label htmlFor="why" id="whyL">
            {t(`vd_why_${choix}` as const)}
          </label>
          <span className="note" id="whyN">
            {t(`vd_why_${choix}_note` as const)}
            {choix !== proposee ? ` ${t('vd_why_desaccord')}` : ''}
          </span>
          <div className="wchips" id="wChips">
            {PUCES[choix].map((p) => (
              <button
                key={p}
                type="button"
                className="wchip"
                aria-pressed={puces.includes(p)}
                onClick={() =>
                  setPuces((l) =>
                    l.includes(p) ? l.filter((x) => x !== p) : [...l, p],
                  )
                }
              >
                {td(p)}
              </button>
            ))}
          </div>
          <textarea
            id="why"
            rows={3}
            maxLength={400}
            value={texte}
            placeholder={t(`vd_why_${choix}_exemple` as const)}
            onChange={(e) => setTexte(e.target.value)}
          />
          <span className="note">{t('vd_why_retour')}</span>
        </div>
      )}

      {erreur && (
        <p className="hint" role="alert">
          {erreur}
        </p>
      )}

      <div className="foot" id="vFoot">
        {prise && v.decideLe && (
          <span className="note">
            {t('decide_par_le', {
              qui: v.decidePar ?? '',
              quand: formatDateHeure(v.decideLe, locale),
            })}
          </span>
        )}
        <button
          id="validate"
          ref={refBouton}
          type="button"
          className={`btn ${fete || (prise ? 'settled' : '')}`}
          style={
            fete === 'settled' || prise
              ? ({ '--set': COULEUR[prise ?? choix] } as React.CSSProperties)
              : undefined
          }
          disabled={envoi || !!prise}
          onClick={() => void decider(choix)}
        >
          {libelleBouton}
        </button>
      </div>

      {/* US-70 : la suite dépend de la décision */}
      {prise && fete !== 'celebrate' && (
        <div className="afterb" id="afterBox">
          {prise === 'suivre' ? (
            <>
              <b>{t('vd_apres_suivre')}</b>
              <span>{t('vd_apres_suivre_detail')}</span>
              <div className="r">
                <Link href={`/analyses/${analyse.id}/plan`} className="btn">
                  {t('vd_preparer_plan')} <span aria-hidden="true">›</span>
                </Link>
              </div>
            </>
          ) : prise === 'surveiller' ? (
            <>
              <b>{t('vd_apres_surveiller')}</b>
              <span>{t('vd_apres_surveiller_detail')}</span>
              <label>
                <input type="checkbox" defaultChecked />{' '}
                {t('vd_alerte_score', {
                  seuil: Math.min(95, Math.max(SEUIL_DURABLE, v.score + 8)),
                  score: v.score,
                })}
              </label>
              <label>
                <input type="checkbox" defaultChecked /> {t('vd_alerte_source')}
              </label>
              <label>
                <input type="checkbox" defaultChecked /> {t('vd_alerte_prix')}
              </label>
              <label>
                <input type="checkbox" /> {t('vd_alerte_pays')}
              </label>
              <div className="r">
                <span className="note">{t('vd_prevenir_par')}</span>
                <select aria-label={t('vd_canal')}>
                  <option>{t('vd_canal_sillage')}</option>
                  <option>E-mail</option>
                  <option>Teams</option>
                </select>
                <button
                  className="btn sm"
                  type="button"
                  onClick={() => setAlertes(true)}
                >
                  {alertes ? t('vd_alertes_activees') : t('vd_activer_alertes')}
                </button>
                <span className="ph">{t('simule')}</span>
              </div>
              <div className="r">
                <button
                  className="btn ghost sm"
                  type="button"
                  disabled={envoi}
                  onClick={() => {
                    setChoix('suivre');
                    setFete('');
                    void decider('suivre');
                  }}
                >
                  {t('vd_suivre_maintenant')}
                </button>
                <Link href="/tendances" className="btn ghost sm">
                  {t('vd_autre_tendance')}
                </Link>
              </div>
            </>
          ) : (
            <>
              <b>{t('vd_apres_ignorer')}</b>
              <span>{t('vd_apres_ignorer_detail')}</span>
              <div className="r">
                <Link href="/tendances" className="btn ghost sm">
                  {t('vd_autre_tendance')}
                </Link>
              </div>
            </>
          )}
        </div>
      )}

      <HistoriqueVerdict courante={analyse.id} maj={v.decideLe} />

      <PanneauDetail
        cartes={cartesAgents(analyse, resume, locale, m)}
        tendance={nom}
        cible={cible}
        onCible={setCible}
      />
    </div>
  );
}
