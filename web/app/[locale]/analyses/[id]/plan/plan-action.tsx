'use client';

import { useTd } from '@/lib/traduction';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { useEffect, useState } from 'react';
import { ApiError, apiDelete, apiGet, apiPost } from '@/lib/api';
import { formatDateHeure } from '@/lib/format';
import {
  CHIP_PRIORITE,
  chipUrgence,
  iconeEquipe,
  jourMois,
  type Plan,
} from '@/lib/plan';
import { libelleVerdict } from '@/lib/verdict';
import type { Analyse } from '@/lib/analyse';
import { BarreTendance, useResume } from '../barre-tendance';
import { DeuxVolets } from '../../../volets';
import { EnvoiAlerte } from './envoi-alerte';

// US-27 : le plan d'action par pôle, selon la maquette finale
type Prevision = {
  risquePrix: { niveau: 'faible' | 'moyen' | 'eleve' | null };
};
const FAMILLES = ['gourmand', 'fruite', 'vert', 'floral'];

export function PlanAction({ id }: { id: string }) {
  const td = useTd();
  const locale = useLocale();
  const t = useTranslations();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [aValider, setAValider] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [choisie, setChoisie] = useState<string | null>(null);
  const [ajout, setAjout] = useState(false);
  const [erreurAjout, setErreurAjout] = useState<string | null>(null);
  // « Créez votre propre pôle » : son nom et son destinataire (US-72)
  const [nouveauNom, setNouveauNom] = useState('');
  const [nouveauQui, setNouveauQui] = useState('');
  // Envoi à tous les pôles, simulé (ADR 0015) : rien ne part, c'est dit
  const [envoyes, setEnvoyes] = useState<Set<string>>(new Set());
  const [envoiTous, setEnvoiTous] = useState<'' | 'fait'>('');
  const [heureEnvoi, setHeureEnvoi] = useState('');
  const [toast, setToast] = useState('');
  const [risque, setRisque] = useState<Prevision['risquePrix'] | null>(null);
  const [analyse, setAnalyse] = useState<Analyse | null>(null);
  const resume = useResume(analyse?.perimetre.tendance.slug);
  const famille = resume?.famille ?? null;

  useEffect(() => {
    apiGet<Plan>(`/analyses/${encodeURIComponent(id)}/plan`)
      .then((p) => {
        setPlan(p);
        setChoisie(p.equipes[0]?.cle ?? null);
      })
      .catch((e: Error) => {
        if (e instanceof ApiError && e.status === 409) setAValider(e.message);
        else setErreur(e.message);
      });
  }, [id]);

  // L'analyse (barre de la tendance) et le risque prix de la prévision Data
  useEffect(() => {
    apiGet<Analyse>(`/analyses/${encodeURIComponent(id)}`)
      .then((a) => {
        setAnalyse(a);
        return apiGet<Prevision>(
          `/tendances/${encodeURIComponent(a.perimetre.tendance.slug)}/prevision`,
        );
      })
      .then((p) => setRisque(p.risquePrix))
      .catch(() => setRisque(null));
  }, [id]);

  function annoncer(texte: string) {
    setToast(texte);
    setTimeout(() => setToast(''), 3400);
  }

  const cadre = (contenu: React.ReactNode) => (
    <section className="view" id="v-alerte">
      <div className="narrow" style={{ maxWidth: 1260 }}>
        {contenu}
      </div>
    </section>
  );
  if (aValider)
    return cadre(
      <div className="empty" style={{ marginTop: 18 }}>
        <b>{t('plan_d_action_pas_encore_disponible')}</b>
        {aValider}
        <Link href={`/analyses/${id}/verdict`} className="btn">
          {t('aller_au_verdict')}
        </Link>
      </div>,
    );
  if (erreur) return cadre(<div className="empty">{erreur}</div>);
  if (!plan) return cadre(<p className="note">{t('chargement')}</p>);

  const equipes = plan.equipes;
  const equipe = equipes.find((e) => e.cle === choisie) ?? equipes[0];
  const chemin = `/analyses/${encodeURIComponent(id)}/plan/equipes`;

  // Comme la maquette : les cartes des pôles passent à « Envoyé ✓ »
  function envoyerATous() {
    setEnvoyes(new Set(equipes.map((e) => e.cle)));
    setEnvoiTous('fait');
    const d = new Date();
    setHeureEnvoi(
      `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
    );
    annoncer(t('plan_envoye_a_n_poles', { n: equipes.length }));
  }

  // US-72 : la croix retire le pôle ; il redevient proposé dans « Ajouter »
  async function retirer(cle: string, nom: string) {
    try {
      const p = await apiDelete<Plan>(`${chemin}/${encodeURIComponent(cle)}`);
      setPlan(p);
      if (choisie === cle) setChoisie(p.equipes[0]?.cle ?? null);
      annoncer(t('plan_retire', { nom }));
    } catch (e) {
      annoncer((e as Error).message);
    }
  }

  // US-28, US-72 : ajouter un pôle prédéfini, en reprendre un, ou en créer un
  async function ajouter(
    corps: { equipe: string } | { nom: string; destinataire?: string },
  ) {
    setErreurAjout(null);
    try {
      const p = await apiPost<Plan>(chemin, corps);
      const cle =
        'equipe' in corps ? corps.equipe : (p.equipes.at(-1)?.cle ?? null);
      setPlan(p);
      setChoisie(cle);
      setAjout(false);
      setNouveauNom('');
      setNouveauQui('');
      const nom = p.equipes.find((e) => e.cle === cle)?.nom ?? '';
      annoncer(t('equipe' in corps ? 'plan_ajoute' : 'plan_cree', { nom }));
    } catch (e) {
      setErreurAjout((e as Error).message);
    }
  }

  const a0 = equipe?.actions[0];

  return (
    <>
      {analyse && <BarreTendance analyse={analyse} resume={resume} />}
      <section className="view" id="v-alerte">
        <div className="narrow" style={{ maxWidth: 1260 }}>
          <div className="eyebrow">{t('apres_la_decision')}</div>
          <h2 className="t">{t('le_plan_d_action_par_equipe')}</h2>
          <p className="lede">{t('plan_lede')}</p>
          <div className="decision">
            <i
              className="dot"
              style={{
                background:
                  famille && FAMILLES.includes(famille)
                    ? `var(--${famille})`
                    : 'var(--muted)',
              }}
            />
            <b id="decName">{plan.tendance}</b>
            <span
              className={`chip ${plan.verdict === 'durable' ? 'go' : 'risk'}`}
              id="decChip"
            >
              {td(libelleVerdict(plan.verdict))}
            </span>
            {risque?.niveau && (
              <span
                className={`chip ${risque.niveau === 'faible' ? 'go' : 'risk'}`}
              >
                {t(`risque_prix_${risque.niveau}`)}
              </span>
            )}
            <span className="note">
              {t('decide_le')} {formatDateHeure(plan.decideLe, locale)}
            </span>
            <button
              type="button"
              id="send"
              className={`btn${envoiTous === 'fait' ? ' done' : ''}`}
              disabled={envoiTous !== '' || equipes.length === 0}
              onClick={envoyerATous}
            >
              {envoiTous === 'fait'
                ? t('plan_envoye_a_tous_les_poles')
                : t('envoyer_le_plan_a_tous_les_poles')}
            </button>
          </div>

          <div
            className="poles"
            id="poles"
            role="tablist"
            aria-label={t('equipes')}
          >
            {equipes.map((e) => {
              const [lettre, fond] = iconeEquipe(e.cle);
              const n = e.actions.length;
              return (
                <div className="pwrap" key={e.cle}>
                  <button
                    type="button"
                    className="prm"
                    aria-label={t('plan_retirer', { nom: e.nom })}
                    title={t('plan_retirer_titre')}
                    onClick={() => retirer(e.cle, e.nom)}
                  >
                    <svg viewBox="0 0 10 10" aria-hidden="true">
                      <path
                        d="M1.5 1.5l7 7M8.5 1.5l-7 7"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                  <button
                    role="tab"
                    className={`pcard${envoyes.has(e.cle) ? ' sent' : ''}`}
                    data-p={e.cle}
                    aria-selected={e.cle === equipe?.cle}
                    onClick={() => setChoisie(e.cle)}
                  >
                    <div className="pc-h">
                      <span className="ico" style={{ background: fond }}>
                        {lettre}
                      </span>
                      <b>{e.nom}</b>
                      {envoyes.has(e.cle) ? (
                        <span className="chip go">{t('plan_envoye_ok')}</span>
                      ) : (
                        <span className={`chip ${chipUrgence(e.urgence)}`}>
                          {td(e.urgence)}
                        </span>
                      )}
                    </div>
                    <span className="eyebrow">{t('premiere_action')}</span>
                    <span className="pc-a">{e.actions[0]?.texte}</span>
                    <div className="pc-f">
                      <span className="note">
                        {t('avant_le')} {jourMois(e.actions[0]?.echeance ?? '')}{' '}
                        · {t('plan_n_actions', { n })}
                      </span>
                    </div>
                  </button>
                </div>
              );
            })}
            <button
              className="pcard add"
              id="addPole"
              type="button"
              onClick={() => setAjout(true)}
            >
              <span className="ico">+</span>
              <b>{t('plan_ajouter_pole')}</b>
              <span className="note">{t('plan_ajouter_pole_note')}</span>
            </button>
          </div>

          {ajout && (
            <div
              className="modal"
              id="modal"
              role="presentation"
              onClick={() => setAjout(false)}
            >
              <div
                className="mpanel"
                role="dialog"
                aria-modal="true"
                aria-labelledby="mTitle"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.key === 'Escape' && setAjout(false)}
              >
                <div className="phead">
                  <h3 id="mTitle">{t('plan_ajouter_pole')}</h3>
                  <button
                    className="x"
                    id="mClose"
                    onClick={() => setAjout(false)}
                    autoFocus
                  >
                    {t('fermer')}
                  </button>
                </div>
                <div id="mBody">
                  <p className="note" style={{ margin: 0 }}>
                    {t('plan_ajout_note')}
                  </p>
                  {plan.disponibles.length > 0 && (
                    <div className="cat">
                      {plan.disponibles.map((d) => (
                        <button
                          key={d.cle}
                          onClick={() => ajouter({ equipe: d.cle })}
                        >
                          <span
                            className="ico"
                            style={{ background: '#34373C' }}
                          >
                            +
                          </span>
                          <span className="t">
                            <b>{d.nom}</b>
                            <span>{d.destinataire}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  <form
                    className="newpole"
                    id="newPole"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const nom = nouveauNom.trim();
                      if (nom)
                        ajouter({
                          nom,
                          destinataire: nouveauQui.trim() || undefined,
                        });
                    }}
                  >
                    <b style={{ fontSize: 14 }}>{t('plan_creer_pole')}</b>
                    <div className="r">
                      <input
                        id="npName"
                        value={nouveauNom}
                        onChange={(e) => setNouveauNom(e.target.value)}
                        placeholder={t('plan_nom_pole')}
                        aria-label={t('plan_nom_pole_aria')}
                        required
                      />
                      <input
                        id="npWho"
                        value={nouveauQui}
                        onChange={(e) => setNouveauQui(e.target.value)}
                        placeholder={t('plan_qui_pole')}
                        aria-label={t('plan_qui_pole_aria')}
                      />
                      <button className="btn sm" type="submit">
                        {t('plan_creer_ok')}
                      </button>
                    </div>
                  </form>
                  {erreurAjout && (
                    <p className="hint" role="alert">
                      {erreurAjout}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          <DeuxVolets
            colonnes={['minmax(0,1.2fr)', 'minmax(0,1fr)']}
            style={{ marginTop: 20 }}
            gauche={{
              titre: t('plan_prepare'),
              nom: t('plan_prepare_nom'),
              contenu: (
                <div className="card" id="plan" role="tabpanel">
                  {!equipe || !a0 ? (
                    <p className="note" style={{ margin: 0 }}>
                      {t('plan_aucun_pole')}
                    </p>
                  ) : (
                    <>
                      <div className="phead">
                        <div>
                          <div className="eyebrow">{t('plan_pour')}</div>
                          <h3>{equipe.nom}</h3>
                          <span className="note">{equipe.destinataire}</span>
                        </div>
                        <span className={`chip ${chipUrgence(equipe.urgence)}`}>
                          {td(equipe.urgence)}
                        </span>
                      </div>
                      <div className="brief3">
                        <div>
                          <span className="eyebrow">{t('plan_conclu')}</span>
                          <p>{equipe.conclusion}</p>
                        </div>
                        <div>
                          <span className="eyebrow">{t('plan_attendu')}</span>
                          <p>
                            <b>
                              {t('plan_n_actions', {
                                n: equipe.actions.length,
                              })}
                            </b>
                            {t('plan_dont_premiere', {
                              action: a0.texte.toLowerCase(),
                            })}
                          </p>
                        </div>
                        <div>
                          <span className="eyebrow">{t('plan_echeance')}</span>
                          <p className="big">{jourMois(a0.echeance)}</p>
                          <span className="note">
                            {t('plan_pour_premiere')}
                          </span>
                        </div>
                      </div>
                      <ol className="steps2">
                        {equipe.actions.map((a, i) => (
                          <li key={a.texte}>
                            <span className="num">{i + 1}</span>
                            <span>
                              <b>{a.texte}</b>
                              <span className="note">
                                {a.qui} {t('avant_le_2')} {jourMois(a.echeance)}
                              </span>
                            </span>
                            <span
                              className={`chip ${CHIP_PRIORITE[a.priorite]}`}
                            >
                              {td(a.priorite)}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </>
                  )}
                </div>
              ),
            }}
            droite={{
              titre: t('plan_message_equipe'),
              nom: t('plan_message_equipe_nom'),
              contenu: equipe ? (
                <EnvoiAlerte
                  key={equipe.cle}
                  id={id}
                  plan={plan}
                  equipe={equipe}
                  envoye={envoyes.has(equipe.cle)}
                  onEnvoye={(canal) => {
                    setEnvoyes((s) => new Set(s).add(equipe.cle));
                    annoncer(
                      t('plan_envoye_au_pole', { nom: equipe.nom, canal }),
                    );
                  }}
                />
              ) : (
                <div className="card" id="sendCard" />
              ),
            }}
          />
          {envoiTous === 'fait' && (
            <div className="sentbox" id="sentBox">
              <b>{t('plan_envoye_a_heure', { h: heureEnvoi })}</b>
              <span>
                {t('plan_poles_prevenus', {
                  liste: equipes.map((e) => e.nom).join(', '),
                })}
              </span>
              <span className="note">{t('plan_envoi_simule_note')}</span>
              <div className="r">
                <Link href="/tendances" className="btn sm">
                  {t('plan_analyser_autre')}
                </Link>
                <Link href={`/analyses/${id}/verdict`} className="btn ghost sm">
                  {t('plan_voir_decisions')}
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>
      <div className={`toast${toast ? ' on' : ''}`} role="status" id="toast">
        {toast}
      </div>
    </>
  );
}
