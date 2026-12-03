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
import { useTd } from '@/lib/traduction';
import { ajusterCanvas } from '@/lib/poudre';
import { mouvementReduit } from '@/lib/canvas-anime';
import { teinte } from '@/lib/teinte';

// Icône de chaque outil (design)
const OUTILS: Record<string, [string, string]> = {
  'SAP Ariba': ['S', '#35373D'],
  Salesforce: ['☁', '#35373D'],
  'Power BI': ['▤', '#433614'],
  Notion: ['N', '#34373C'],
  'Assistant IA (MCP)': ['{ }', '#3D4147'],
  SAP: ['S', '#35373D'],
  'Data lake': ['≋', '#34373C'],
};

// Étape 6 · Données, comme dans le design : ce qui entre dans Sillage, ce qui en
// sort vers chaque équipe. Sources et modules : état réel du service Data.
export function VueDonnees() {
  const t = useTranslations();
  const td = useTd();
  // Clé construite (source_…, equipe_…) : toutes existent dans messages/*.json
  const tk = (cle: string) => t(cle as never);
  const locale = useLocale();
  const [sante, setSante] = useState<Sante | null>(null);
  const [erreur, setErreur] = useState(false);
  const [choisie, setChoisie] = useState(EQUIPES[0].cle);
  // Comme la maquette : un clic coupe une source pour les agents, un autre la
  // réactive ; les sources ajoutées restent à connecter. Démonstration, rien
  // n'est changé dans le service Data.
  const [coupees, setCoupees] = useState<Set<string>>(new Set());
  const [ajoutees, setAjoutees] = useState<string[]>([]);
  const [ajout, setAjout] = useState(false);
  const [nouvelle, setNouvelle] = useState('');
  const [toast, setToast] = useState('');
  const annoncer = (texte: string) => {
    setToast(texte);
    setTimeout(() => setToast(''), 3400);
  };
  const basculer = (cle: string, aConnecter: boolean) => {
    if (aConnecter && !coupees.has(cle))
      return annoncer(t('src_a_connecter_toast'));
    const coupe = !coupees.has(cle);
    setCoupees((c) => {
      const n = new Set(c);
      if (coupe) n.add(cle);
      else n.delete(cle);
      return n;
    });
    annoncer(t(coupe ? 'src_coupee_toast' : 'src_reactivee_toast'));
  };
  const ajouterSource = (e: React.FormEvent) => {
    e.preventDefault();
    const n = nouvelle.trim();
    if (!n) return;
    setAjoutees((a) => [n, ...a]);
    setNouvelle('');
    setAjout(false);
    annoncer(t('src_ajoutee_toast', { nom: n }));
  };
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
              on ? 'rgba(246,195,94,.85)' : teinte('rgba(201,204,214,.45)'),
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
              on ? 'rgba(169,184,245,.95)' : teinte('rgba(201,204,214,.45)'),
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

  const pastille = (
    cle: string,
    statut: 'connecte' | 'a_connecter' | 'indisponible',
  ) => {
    if (coupees.has(cle))
      return <span className="chip off">{t('src_coupee')}</span>;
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
        <div className="cl">
          {sante && (
            <span
              className={`chip ${sante.status === 'ok' ? 'go' : sante.status === 'degrade' ? 'wait' : 'risk'}`}
            >
              {tk(`service_${sante.status}`)}
            </span>
          )}
          <button
            className="btn sm"
            type="button"
            id="addSrc"
            onClick={() => setAjout(true)}
          >
            {t('src_ajouter')}
          </button>
        </div>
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
                {ajoutees.map((n) => (
                  <div key={n} className="src-i" data-in="custom">
                    <i
                      className="dot"
                      style={{ background: 'var(--floral)' }}
                    />
                    {n}
                    {pastille(`+${n}`, 'a_connecter')}
                  </div>
                ))}
                {sante.sources.map((s) => (
                  <div
                    key={s.cle}
                    className={`src-i${alimente(equipe, s.cle) ? ' on' : ''}${coupees.has(s.cle) ? ' cut' : ''}`}
                    data-in={s.cle}
                    role="button"
                    tabIndex={0}
                    onClick={() => basculer(s.cle, s.statut !== 'connecte')}
                    onKeyDown={(e) =>
                      (e.key === 'Enter' || e.key === ' ') &&
                      basculer(s.cle, s.statut !== 'connecte')
                    }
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
                    {td(s.nom)}
                    {pastille(s.cle, s.statut)}
                  </div>
                ))}
              </div>
              <div className="grp">
                <b>{t('donnees_givaudan')}</b>
                {INTERNES.map((k) => (
                  <div
                    key={k}
                    className={`src-i${alimente(equipe, k) ? ' on' : ''}${coupees.has(k) ? ' cut' : ''}`}
                    data-in={k}
                    role="button"
                    tabIndex={0}
                    onClick={() => basculer(k, true)}
                    onKeyDown={(e) =>
                      (e.key === 'Enter' || e.key === ' ') && basculer(k, true)
                    }
                  >
                    <i
                      className="dot"
                      style={{ background: 'var(--gourmand)' }}
                    />
                    {t(`interne_${k}`)}
                    {pastille(k, 'a_connecter')}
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
                const [ico, fond] = OUTILS[e.outil] ?? ['·', '#34373C'];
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
          <div className="recv">
            {tk(`recoit_${equipe.cle}`)
              .replace(/\.$/, '')
              .split(/, (?![^(]*\))/)
              .map((r) => (
                <div key={r}>
                  <b>{r.charAt(0).toUpperCase() + r.slice(1)}</b>
                </div>
              ))}
          </div>
        </div>
      )}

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
              <h3 id="mTitle">{t('src_ajouter_titre')}</h3>
              <button className="x" id="mClose" onClick={() => setAjout(false)}>
                {t('fermer')}
              </button>
            </div>
            <form
              id="addSrcF"
              style={{ display: 'grid', gap: 10 }}
              onSubmit={ajouterSource}
            >
              <label htmlFor="nsName">{t('src_nom')}</label>
              <input
                id="nsName"
                autoFocus
                value={nouvelle}
                onChange={(e) => setNouvelle(e.target.value)}
                placeholder={t('src_nom_exemple')}
                style={{
                  padding: 10,
                  borderRadius: 10,
                  border: '1px solid var(--glass-line)',
                  background: 'var(--glass)',
                  color: 'var(--ink)',
                }}
              />
              <button className="btn" type="submit">
                {t('src_ajouter_ok')}
              </button>
              <p className="note" style={{ margin: 0 }}>
                {t('src_ajout_note')}
              </p>
            </form>
          </div>
        </div>
      )}
      <div className={`toast${toast ? ' on' : ''}`} role="status" id="toast">
        {toast}
      </div>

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
