'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { apiGet } from '@/lib/api';
import {
  alimente,
  chipSource,
  EQUIPES,
  INTERNES,
  type Sante,
} from '@/lib/donnees';
import { formatDate } from '@/lib/format';
import { ajusterCanvas } from '@/lib/poudre';
import { mouvementReduit } from '@/lib/canvas-anime';

// Icône de chaque outil (design)
const OUTILS: Record<string, [string, string]> = {
  'SAP Ariba': ['S', '#E2F1FB'],
  Salesforce: ['☁', '#E3EEFF'],
  'Power BI': ['▤', '#FFF4D6'],
  Notion: ['N', '#F1F2F6'],
  'Assistant IA (MCP)': ['{ }', '#DDF3E8'],
  SAP: ['S', '#E2F1FB'],
  'Data lake': ['≋', '#F1F2F6'],
};

// Étape 6 · Données, comme dans le design : ce qui entre dans Sillage, ce qui en
// sort vers chaque équipe. Sources et modules : état réel du service Data.
export function VueDonnees() {
  const t = useTranslations();
  // Clé construite (source_…, equipe_…) : toutes existent dans messages/*.json
  const tk = (cle: string) => t(cle as never);
  const locale = useLocale();
  const [sante, setSante] = useState<Sante | null>(null);
  const [erreur, setErreur] = useState(false);
  const [choisie, setChoisie] = useState(EQUIPES[0].cle);
  const refHub = useRef<HTMLDivElement>(null);
  const refC = useRef<HTMLCanvasElement>(null);
  const equipe = EQUIPES.find((e) => e.cle === choisie) ?? EQUIPES[0];
  const refEquipe = useRef(equipe);
  useEffect(() => {
    refEquipe.current = equipe;
  });

  useEffect(() => {
    apiGet<Sante>('/donnees/sante')
      .then(setSante)
      .catch(() => setErreur(true));
  }, []);

  // Les liens du hub : entrées vers Sillage, Sillage vers les équipes
  useEffect(() => {
    const hub = refHub.current;
    const c = refC.current;
    const q = c?.getContext('2d');
    if (!hub || !c || !q || !sante) return;
    let W = 0;
    let H = 0;
    const preparer = () => {
      const a = ajusterCanvas(c);
      if (a) ({ w: W, h: H } = a);
    };
    preparer();
    const t0 = performance.now();
    const ancre = (el: Element, cote: 'g' | 'd'): [number, number] => {
      const h = hub.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return [
        (cote === 'd' ? r.right : r.left) - h.left,
        r.top - h.top + r.height / 2,
      ];
    };
    const ligne = (
      a: [number, number],
      b: [number, number],
      col: string,
      w: number,
      av: number | null,
    ) => {
      const mx = (a[0] + b[0]) / 2;
      q.strokeStyle = col;
      q.lineWidth = w;
      q.beginPath();
      q.moveTo(a[0], a[1]);
      q.bezierCurveTo(mx, a[1], mx, b[1], b[0], b[1]);
      q.stroke();
      if (av === null) return;
      for (let k = 0; k < 3; k++) {
        const t2 = (av + k / 3) % 1;
        const u = 1 - t2;
        const X =
          u * u * u * a[0] +
          3 * u * u * t2 * mx +
          3 * u * t2 * t2 * mx +
          t2 * t2 * t2 * b[0];
        const Y =
          u * u * u * a[1] +
          3 * u * u * t2 * a[1] +
          3 * u * t2 * t2 * b[1] +
          t2 * t2 * t2 * b[1];
        q.fillStyle = col.replace(/[\d.]+\)$/, '1)');
        q.beginPath();
        q.arc(X, Y, 3, 0, 6.283);
        q.fill();
      }
    };
    const visible = (el: Element) => {
      const sc = el.closest('.scrollcol')?.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const m = r.top + r.height / 2;
      return !sc || (m > sc.top && m < sc.bottom);
    };
    let raf = 0;
    const image = (now: number) => {
      q.clearRect(0, 0, W, H);
      if (innerWidth >= 1000) {
        const core = hub.querySelector('#core');
        if (core) {
          const e = refEquipe.current;
          const av = mouvementReduit() ? null : ((now - t0) / 1800) % 1;
          const cG = ancre(core, 'g');
          const cD = ancre(core, 'd');
          hub.querySelectorAll<HTMLElement>('.src-i').forEach((el) => {
            if (!visible(el)) return;
            const on = alimente(e, el.dataset.in ?? '');
            ligne(
              ancre(el, 'd'),
              cG,
              on ? 'rgba(246,195,94,.85)' : 'rgba(201,204,214,.45)',
              on ? 2 : 1,
              on ? av : null,
            );
          });
          hub.querySelectorAll<HTMLElement>('.tout').forEach((el) => {
            if (!visible(el)) return;
            const on = el.dataset.team === e.cle;
            ligne(
              cD,
              ancre(el, 'g'),
              on ? 'rgba(169,184,245,.95)' : 'rgba(201,204,214,.45)',
              on ? 2 : 1,
              on ? av : null,
            );
          });
        }
      }
      raf = requestAnimationFrame(image);
    };
    raf = requestAnimationFrame(image);
    const obs = new ResizeObserver(preparer);
    obs.observe(c);
    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
    };
  }, [sante]);

  const pastille = (statut: 'connecte' | 'a_connecter' | 'indisponible') => {
    const p = chipSource(statut);
    return <span className={`chip ${p.chip}`}>{tk(`source_${p.cle}`)}</span>;
  };

  return (
    <>
      <div className="head">
        <div>
          <div className="eyebrow">{t('donnees_eyebrow')}</div>
          <h2 className="t">{t('donnees_titre')}</h2>
          <p className="lede">{t('donnees_lede')}</p>
        </div>
        {sante && (
          <span
            className={`chip ${sante.status === 'ok' ? 'go' : sante.status === 'degrade' ? 'wait' : 'risk'}`}
          >
            {tk(`service_${sante.status}`)}
          </span>
        )}
      </div>

      {erreur && <div className="empty">{t('donnees_indisponibles')}</div>}

      {sante && (
        <div className="hub" id="hub" ref={refHub}>
          <canvas id="c-hub" ref={refC} aria-hidden="true" />
          <div className="hcol">
            <div className="eyebrow">{t('ce_qui_entre')}</div>
            <div className="scrollcol">
              <div className="grp">
                <b>{t('donnees_publiques')}</b>
                {sante.sources.map((s) => (
                  <div
                    key={s.cle}
                    className={`src-i${alimente(equipe, s.cle) ? ' on' : ''}`}
                    data-in={s.cle}
                    title={
                      s.raison ??
                      (s.miseAJour
                        ? `${t('donnees_au')} ${formatDate(s.miseAJour, locale)}`
                        : undefined)
                    }
                  >
                    <i
                      className="dot"
                      style={{ background: 'var(--floral)' }}
                    />
                    {s.nom}
                    {pastille(s.statut)}
                  </div>
                ))}
              </div>
              <div className="grp">
                <b>{t('donnees_givaudan')}</b>
                {INTERNES.map((k) => (
                  <div
                    key={k}
                    className={`src-i${alimente(equipe, k) ? ' on' : ''}`}
                    data-in={k}
                  >
                    <i
                      className="dot"
                      style={{ background: 'var(--gourmand)' }}
                    />
                    {t(`interne_${k}`)}
                    {pastille('a_connecter')}
                  </div>
                ))}
              </div>
            </div>
            <div className="more note">{t('faites_defiler')}</div>
          </div>
          <div className="hcol mid">
            <div className="core" id="core">
              <span className="logo">
                <i />
                Sillage
              </span>
              <span className="note">{t('analyse_croise_decide')}</span>
            </div>
            <ul className="made">
              {Object.entries(sante.modules).map(([m, etat]) => (
                <li key={m}>
                  {tk(`module_${m}`)}{' '}
                  {etat === 'ok' ? '✓' : `· ${t('source_indisponible')}`}
                </li>
              ))}
            </ul>
          </div>
          <div className="hcol">
            <div className="eyebrow">{t('ce_qui_sort')}</div>
            <div className="scrollcol" id="teamsOut">
              {EQUIPES.map((e) => {
                const [ico, fond] = OUTILS[e.outil] ?? ['·', '#F1F2F6'];
                return (
                  <button
                    key={e.cle}
                    type="button"
                    className="tout"
                    data-team={e.cle}
                    aria-pressed={e.cle === choisie}
                    onClick={() => setChoisie(e.cle)}
                  >
                    <span className="ico" style={{ background: fond }}>
                      {ico}
                    </span>
                    <span className="t">
                      <b>{tk(`equipe_${e.cle}`)}</b>
                      <span>{t('dans_outil', { outil: e.outil })}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="more note">{t('faites_defiler')}</div>
          </div>
        </div>
      )}

      {sante && (
        <div className="card" id="teamDetail" style={{ marginTop: 18 }}>
          <div className="phead">
            <div>
              <div className="eyebrow">{t('ce_que_recoit_l_equipe')}</div>
              <h3>
                {tk(`equipe_${equipe.cle}`)} ·{' '}
                {t('dans_outil', { outil: equipe.outil })}
              </h3>
            </div>
            <div className="cl">
              {equipe.canaux.map((c) => (
                <span key={c} className="chip off">
                  {c}
                </span>
              ))}
              <span className="ph">{t('cible')}</span>
            </div>
          </div>
          <p className="note" style={{ margin: 0 }}>
            {tk(`recoit_${equipe.cle}`)}
          </p>
        </div>
      )}

      <details className="tech">
        <summary>{t('version_technique')}</summary>
        <pre className="code">{`API REST de Sillage (NestJS, préfixe /api)
GET  /api/tendances                  catalogue et suivi
GET  /api/tendances/:slug            fiche et signaux sourcés
GET  /api/tendances/:slug/courbe     séries par pays, phases M3
GET  /api/tendances/:slug/prevision  prochains marchés, risque prix
POST /api/analyses                   débat des 5 agents et verdict
GET  /api/analyses/:id/plan          plan d'action par équipe
GET  /api/donnees/sante              modules et sources du service Data

Service Data Sillage : contrat ia/openapi.yaml v${sante?.versionContrat ?? '0.3.0'} (ADR 0017).`}</pre>
      </details>
    </>
  );
}
