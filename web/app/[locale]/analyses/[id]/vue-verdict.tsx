'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { apiGet, apiPost, type TendanceResume } from '@/lib/api';
import type { Analyse, Message } from '@/lib/analyse';
import { mouvementReduit } from '@/lib/canvas-anime';
import { condenser, etinceler } from '@/lib/effets';
import { formatDateHeure } from '@/lib/format';
import { useTd } from '@/lib/traduction';
import { FIABILITE, libelleVerdict, verdictRetenu } from '@/lib/verdict';
import { DetailMessage } from './detail-message';

const JUSTIFICATION_MIN = 10;
const DESCRIPTION = {
  durable: 'Lancer un projet et prévenir les achats',
  buzz: 'Classer comme buzz passager',
};
// Couleur du bouton une fois la décision posée (design)
const COULEUR = { durable: '#F6C35E', buzz: '#E4E6EC' };

type Prevision = {
  prochainsMarches: { pays: string; delaiMois: number; confiance: string }[];
};

// Étape 4 · Verdict, comme dans le design : le Stratège propose à partir du
// modèle M2 et du débat ; Camille valide ou change, justification à l'appui
// (US-25, US-26). La décision passe par l'API, puis ouvre le plan d'action.
export function VueVerdict({
  analyse,
  onMaj,
}: {
  analyse: Analyse;
  onMaj: (a: Analyse) => void;
}) {
  const t = useTranslations();
  const td = useTd();
  const locale = useLocale();
  const router = useRouter();
  const refFx = useRef<HTMLCanvasElement>(null);
  const refBouton = useRef<HTMLButtonElement>(null);
  const v = analyse.verdict;
  const [choix, setChoix] = useState<'buzz' | 'durable'>(
    v?.propose ?? 'durable',
  );
  const [justification, setJustification] = useState('');
  const [raison, setRaison] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [fete, setFete] = useState<'celebrate' | 'settled' | ''>('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [ouvert, setOuvert] = useState<Message | null>(null);
  const [tendance, setTendance] = useState<TendanceResume | null>(null);
  const [prevision, setPrevision] = useState<Prevision | null>(null);
  const slug = analyse.perimetre.tendance.slug;

  useEffect(() => {
    apiGet<TendanceResume>(`/tendances/${encodeURIComponent(slug)}`)
      .then(setTendance)
      .catch(() => setTendance(null));
    apiGet<Prevision>(`/tendances/${encodeURIComponent(slug)}/prevision`)
      .then(setPrevision)
      .catch(() => setPrevision(null));
  }, [slug]);

  if (!v) return null;
  const decide = v.statut !== 'propose';
  const change = choix !== v.propose;
  const messages = analyse.messages ?? [];
  const prix = analyse.chaine?.prix[0];
  const variation = prix?.variationPct ?? null;

  // La poudre se condense sur le bouton, puis l'étape Alerte s'ouvre
  async function decider() {
    setEnvoi(true);
    setErreur(null);
    let maj: Analyse;
    try {
      maj = await apiPost<Analyse>(
        `/analyses/${analyse.id}/verdict/${change ? 'modification' : 'validation'}`,
        change ? { verdict: choix, justification } : undefined,
      );
    } catch (e) {
      setErreur((e as Error).message);
      setEnvoi(false);
      return;
    }
    const fin = () => {
      onMaj(maj);
      router.push(`/analyses/${analyse.id}/plan`);
    };
    const b = refBouton.current;
    const c = refFx.current;
    if (!b || !c || mouvementReduit()) return fin();
    const r = b.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    condenser(c, cx, cy, 1250, () => {
      setFete('celebrate');
      etinceler(c, cx, cy, 170, 1100);
      setTimeout(() => {
        setFete('settled');
        setTimeout(fin, 1400);
      }, 1300);
    });
  }

  const barre = (libelle: string, valeur: string, part: number) => (
    <div className="bar" key={libelle}>
      <div className="l">
        <span>{libelle}</span>
        <b>{valeur}</b>
      </div>
      <i
        style={{
          background: `linear-gradient(90deg,var(--ink) ${Math.round(part)}%,#E9EBF1 ${Math.round(part)}%)`,
        }}
      />
    </div>
  );
  const aVenir = td('À venir');
  const retenu = decide ? verdictRetenu(v) : choix;

  return (
    <div className="narrow">
      <canvas id="fx" ref={refFx} aria-hidden="true" />
      <div className="eyebrow">{t('moment_decisif')}</div>
      <h2 className="t">
        {t('verdict_propose_pour_nom', { nom: analyse.perimetre.tendance.nom })}
      </h2>
      <p className="lede">{t('le_stratege_propose_vous_gardez_la_decision')}</p>

      <div
        className="opts two"
        role="group"
        aria-label={t('choisir_le_verdict')}
      >
        {(['durable', 'buzz'] as const).map((o) => (
          <button
            key={o}
            type="button"
            className="opt"
            aria-pressed={retenu === o}
            disabled={decide}
            onClick={() => {
              setChoix(o);
              setRaison(o !== v.propose);
            }}
          >
            <div className="h">
              <b>{td(libelleVerdict(o))}</b>
              {o === v.propose && (
                <span className="chip go">{t('propose_par_le_stratege')}</span>
              )}
            </div>
            <span className="d">{td(DESCRIPTION[o])}</span>
          </button>
        ))}
      </div>

      <div className="g4">
        <div className="card">
          <h3>{t('score_buzz_ou_durable')}</h3>
          <div className="score">
            {v.score}{' '}
            <span style={{ fontSize: 16, color: 'var(--muted)' }}>/ 100</span>
          </div>
          {barre(
            t('duree'),
            tendance?.dureeMois != null
              ? t('n_mois', { n: tendance.dureeMois })
              : aVenir,
            Math.min(100, ((tendance?.dureeMois ?? 0) / 60) * 100),
          )}
          {barre(
            t('geographie'),
            tendance?.nbPays != null
              ? t('n_pays', { n: tendance.nbPays })
              : aVenir,
            ((tendance?.nbPays ?? 0) / 5) * 100,
          )}
          {barre(
            t('matiere'),
            variation === null
              ? aVenir
              : `${variation >= 0 ? '+' : ''}${variation.toLocaleString(locale)} %`,
            Math.max(0, Math.min(100, (variation ?? 0) * 2)),
          )}
          <p className="note" style={{ margin: 0 }}>
            {t('calcule_par_le_modele_m2')}
          </p>
        </div>

        <div className="card">
          <h3>
            {t('pourquoi_verdict_selon_stratege', {
              verdict: td(libelleVerdict(v.propose)).toLowerCase(),
            })}
          </h3>
          <ol className="args">
            {v.raisons.map((r) => {
              const m = messages.find((x) => x.tour === r.messageTour);
              return (
                <li key={r.messageTour + r.texte}>
                  <div>
                    <p>{r.texte}</p>
                    {m && m.sources.length > 0 && (
                      <button
                        type="button"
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
          <div className="markets">
            <b style={{ fontSize: 14 }}>{t('marches_suivants_probables')}</b>
            {prevision?.prochainsMarches.length ? (
              prevision.prochainsMarches.map((p) => (
                <span key={p.pays} className="chip wait">
                  {p.pays} · {t('n_mois', { n: p.delaiMois })}
                </span>
              ))
            ) : (
              <span className="chip off">{aVenir}</span>
            )}
          </div>
          <span className={`chip ${FIABILITE[v.fiabilite].chip}`}>
            {td(FIABILITE[v.fiabilite].libelle)}
          </span>
          <p className="note" style={{ margin: 0 }}>
            {v.explicationFiabilite}
          </p>
        </div>
      </div>

      {v.reserve && (
        <div className="reserve">
          <b>{t('reserve_du_sceptique')}</b>
          <span>{v.reserve}</span>
        </div>
      )}

      {!decide && raison && change && (
        <div style={{ marginTop: 14 }}>
          <label htmlFor="why" className="eyebrow">
            {t('pourquoi_changez_vous_le_verdict_obligatoire')}
          </label>
          <textarea
            id="why"
            rows={3}
            minLength={JUSTIFICATION_MIN}
            maxLength={500}
            value={justification}
            onChange={(e) => setJustification(e.target.value)}
            placeholder={t('pourquoi_votre_expertise_contredit_elle_l_analys')}
          />
        </div>
      )}

      {erreur && (
        <p className="hint" role="alert">
          {erreur}
        </p>
      )}

      <div className="foot">
        {decide ? (
          <>
            <span className="note">
              {t('decide_par_le', {
                qui: v.decidePar ?? '',
                quand: v.decideLe ? formatDateHeure(v.decideLe, locale) : '',
              })}
            </span>
            <Link href={`/analyses/${analyse.id}/plan`} className="btn">
              {t('voir_le_plan_d_action')}
            </Link>
          </>
        ) : (
          <>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                const autre = v.propose === 'durable' ? 'buzz' : 'durable';
                setChoix(autre);
                setRaison(true);
              }}
            >
              {t('changer_de_verdict')}
            </button>
            <button
              id="validate"
              ref={refBouton}
              type="button"
              className={`btn ${fete}`}
              style={
                fete === 'settled'
                  ? ({ '--set': COULEUR[choix] } as React.CSSProperties)
                  : undefined
              }
              disabled={
                envoi ||
                (change && justification.trim().length < JUSTIFICATION_MIN)
              }
              onClick={() => void decider()}
            >
              {fete === 'settled'
                ? t(choix === 'durable' ? 'tendance_suivie' : 'classee_buzz')
                : fete === 'celebrate'
                  ? t('tendance_validee')
                  : `${t('valider')} : ${td(libelleVerdict(choix)).toLowerCase()}`}
            </button>
          </>
        )}
      </div>

      <DetailMessage
        messages={messages}
        message={ouvert}
        onFermer={() => setOuvert(null)}
      />
    </div>
  );
}
