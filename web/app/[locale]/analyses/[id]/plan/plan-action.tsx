'use client';

import { useTd } from '@/lib/traduction';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { useEffect, useRef, useState } from 'react';
import { ApiError, apiGet, apiPost } from '@/lib/api';
import { mouvementReduit } from '@/lib/canvas-anime';
import { cometes } from '@/lib/effets';
import { formatDateHeure } from '@/lib/format';
import {
  CHIP_PRIORITE,
  chipUrgence,
  iconeEquipe,
  jourMois,
  type Plan,
} from '@/lib/plan';
import { libelleVerdict } from '@/lib/verdict';
import { EnvoiAlerte } from './envoi-alerte';

// US-27 : le plan d'action par équipe, repris du prototype
type Prevision = {
  risquePrix: { niveau: 'faible' | 'moyen' | 'eleve' | null };
};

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
  // Envoi à tous les pôles, simulé (ADR 0015) : rien ne part, c'est dit
  const [envoyes, setEnvoyes] = useState<Set<string>>(new Set());
  const [envoiTous, setEnvoiTous] = useState<'' | 'envoi' | 'fait'>('');
  const [toast, setToast] = useState('');
  const [risque, setRisque] = useState<Prevision['risquePrix'] | null>(null);
  const refFx = useRef<HTMLCanvasElement>(null);
  const refEnvoi = useRef<HTMLButtonElement>(null);
  const refPoles = useRef<HTMLDivElement>(null);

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

  // Risque prix de la tendance, d'après la prévision du service Data
  useEffect(() => {
    apiGet<{ perimetre: { tendance: { slug: string } } }>(
      `/analyses/${encodeURIComponent(id)}`,
    )
      .then((a) =>
        apiGet<Prevision>(
          `/tendances/${encodeURIComponent(a.perimetre.tendance.slug)}/prevision`,
        ),
      )
      .then((p) => setRisque(p.risquePrix))
      .catch(() => setRisque(null));
  }, [id]);

  function envoyerATous() {
    if (!plan) return;
    setEnvoiTous('envoi');
    const fini = () => {
      setEnvoyes(new Set(plan.equipes.map((e) => e.cle)));
      setEnvoiTous('fait');
      setToast(t('plan_envoye_a_n_poles', { n: plan.equipes.length }));
      setTimeout(() => setToast(''), 3400);
    };
    const b = refEnvoi.current;
    const c = refFx.current;
    const cartes = [
      ...(refPoles.current?.querySelectorAll<HTMLElement>('[data-p]') ?? []),
    ];
    if (!b || !c || mouvementReduit()) return fini();
    const r = b.getBoundingClientRect();
    cometes(
      c,
      [r.left + r.width / 2, r.top + r.height / 2],
      cartes.map((el) => {
        const q = el.getBoundingClientRect();
        return [q.left + q.width / 2, q.top + q.height / 2];
      }),
      (i) => setEnvoyes((s) => new Set(s).add(cartes[i]?.dataset.p ?? '')),
      fini,
    );
  }

  const retour = (
    <Link href={`/analyses/${id}`} className="lnk">
      {t('retour_a_l_analyse')}
    </Link>
  );

  if (aValider)
    return (
      <>
        {retour}
        <div className="empty" style={{ marginTop: 18 }}>
          <b>{t('plan_d_action_pas_encore_disponible')}</b>
          {aValider}
          <Link href={`/analyses/${id}`} className="btn">
            {t('aller_au_verdict')}
          </Link>
        </div>
      </>
    );
  if (erreur) return <div className="empty">{erreur}</div>;
  if (!plan) return <p className="note">{t('chargement')}</p>;

  const equipe = plan.equipes.find((e) => e.cle === choisie) ?? plan.equipes[0];

  // US-28 : ajouter une équipe au plan ; la liste ne propose que les absentes
  async function ajouter(cle: string) {
    setErreurAjout(null);
    try {
      const p = await apiPost<Plan>(
        `/analyses/${encodeURIComponent(id)}/plan/equipes`,
        { equipe: cle },
      );
      setPlan(p);
      setChoisie(cle);
      setAjout(false);
    } catch (e) {
      setErreurAjout((e as Error).message);
    }
  }

  return (
    <>
      {retour}
      <div className="eyebrow" style={{ marginTop: 14 }}>
        {t('apres_la_decision')}
      </div>
      <h2 className="t">{t('le_plan_d_action_par_equipe')}</h2>
      <p className="lede">
        {t('sillage_traduit_le_verdict_en_actions_concretes')}
      </p>
      <div className="decision">
        <b>{plan.tendance}</b>
        <span className={`chip ${plan.verdict === 'durable' ? 'go' : 'risk'}`}>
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
      </div>

      <div
        className="poles"
        role="tablist"
        aria-label={t('equipes')}
        ref={refPoles}
      >
        {plan.equipes.map((e) => {
          const [lettre, fond] = iconeEquipe(e.cle);
          return (
            <button
              key={e.cle}
              role="tab"
              className="pcard"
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
                  <span className="chip go">{t('envoye')}</span>
                ) : (
                  <span className={`chip ${chipUrgence(e.urgence)}`}>
                    {td(e.urgence)}
                  </span>
                )}
              </div>
              <span className="eyebrow">{t('premiere_action')}</span>
              <span className="pc-a">{e.actions[0]?.texte}</span>
              <span className="note">
                {t('avant_le')} {jourMois(e.actions[0]?.echeance ?? '')} ·{' '}
                {e.actions.length} {t('action')}
                {e.actions.length > 1 ? 's' : ''}
              </span>
            </button>
          );
        })}
        {plan.disponibles.length > 0 && (
          <button className="pcard add" onClick={() => setAjout(true)}>
            <span className="ico">+</span>
            <b>{t('ajouter_une_equipe')}</b>
            <span className="note">
              {plan.disponibles.map((d) => d.nom).join(', ')}
            </span>
          </button>
        )}
      </div>

      {ajout && (
        <div
          className="modal"
          role="presentation"
          onClick={() => setAjout(false)}
        >
          <div
            className="mpanel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-ajout"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.key === 'Escape' && setAjout(false)}
          >
            <div className="phead">
              <h3 id="titre-ajout">{t('ajouter_une_equipe_au_plan')}</h3>
              <button className="x" onClick={() => setAjout(false)} autoFocus>
                {t('fermer')}
              </button>
            </div>
            <div className="cat">
              {plan.disponibles.map((d) => {
                const [lettre, fond] = iconeEquipe(d.cle);
                return (
                  <button key={d.cle} onClick={() => ajouter(d.cle)}>
                    <span className="ico" style={{ background: fond }}>
                      {lettre}
                    </span>
                    <span className="t">
                      <b>{d.nom}</b>
                    </span>
                  </button>
                );
              })}
            </div>
            {erreurAjout && (
              <p className="hint" role="alert">
                {erreurAjout}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="g5">
        {equipe && (
          <div className="card" role="tabpanel">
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
            <div className="concl">
              <b>{t('ce_qu_il_faut_retenir')}</b>
              <p>{equipe.conclusion}</p>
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
                  <span className={`chip ${CHIP_PRIORITE[a.priorite]}`}>
                    {td(a.priorite)}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}
        <EnvoiAlerte id={id} plan={plan} />
      </div>
      <div className="foot">
        <Link href="/donnees" className="btn ghost">
          {t('voir_les_donnees_echangees')}
        </Link>
        <button
          ref={refEnvoi}
          type="button"
          id="send"
          className={`btn${envoiTous === 'envoi' ? ' sending' : envoiTous === 'fait' ? ' done' : ''}`}
          disabled={envoiTous !== ''}
          onClick={envoyerATous}
        >
          {envoiTous === 'fait'
            ? t('plan_envoye_a_tous_les_poles')
            : envoiTous === 'envoi'
              ? t('envoi_en_cours')
              : t('envoyer_le_plan_a_tous_les_poles')}
        </button>
      </div>
      <canvas id="fx" ref={refFx} aria-hidden="true" />
      <div className={`toast${toast ? ' on' : ''}`} role="status">
        {toast}
      </div>
    </>
  );
}
