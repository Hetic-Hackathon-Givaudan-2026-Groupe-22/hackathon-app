'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from '@/i18n/navigation';
import { apiGet } from '@/lib/api';
import type { Analyse } from '@/lib/analyse';
import { mouvementReduit } from '@/lib/canvas-anime';
import {
  creerConstellation,
  type Constellation,
  type TextesConstellation,
} from '@/lib/constellation';
import { couleurFamille, ETEINT, libelleFamille } from '@/lib/famille';
import { ajusterCanvas } from '@/lib/poudre';
import {
  etatAu,
  libelleMois,
  mois,
  type Courbe,
  type Serie,
} from '@/lib/rejeu';
import { lienSource, lignesPrix } from '@/lib/prix';
import { useTd } from '@/lib/traduction';
import { Rejouer } from './rejouer';

// Étape 3 · Constellation, comme dans le design. La galaxie est une
// illustration : seul le chemin fourni par le service Data s'allume (ADR 0017)
export function VueConstellation({
  analyse,
  famille,
}: {
  analyse: Analyse;
  famille: string;
}) {
  const t = useTranslations();
  const td = useTd();
  const locale = useLocale();
  const refC = useRef<HTMLCanvasElement>(null);
  const refP = useRef<HTMLCanvasElement>(null);
  const refBoite = useRef<HTMLDivElement>(null);
  const scene = useRef<Constellation | null>(null);
  const [mode, setMode] = useState<'galaxy' | 'read'>('galaxy');
  const [etape, setEtape] = useState(0);
  const [courbe, setCourbe] = useState<Courbe | null>(null);
  const [curseur, setCurseur] = useState(-1);
  const [replie, setReplie] = useState(false);
  const [rejeuOuvert, setRejeuOuvert] = useState(false);
  const [rejeuAnalyse, setRejeuAnalyse] = useState(false);
  const [sourceOuverte, setSourceOuverte] = useState(false);
  const refPrix = useRef<HTMLDivElement>(null);
  const refRejeu = useRef<HTMLDivElement>(null);

  const slug = analyse.perimetre.tendance.slug;
  const prix = analyse.chaine?.prix[0] ?? null;
  const notesAVenir = !analyse.chaine?.notes.length;

  useEffect(() => {
    apiGet<Courbe>(`/tendances/${encodeURIComponent(slug)}/courbe`)
      .then(setCourbe)
      .catch(() => setCourbe(null));
  }, [slug]);

  // Ce que la scène lit à son ouverture : textes traduits et données de l'analyse
  const entree = useRef({
    t,
    td,
    locale,
    famille,
    prix,
    nom: analyse.perimetre.tendance.nom,
  });
  useEffect(() => {
    entree.current = {
      t,
      td,
      locale,
      famille,
      prix,
      nom: analyse.perimetre.tendance.nom,
    };
  });

  useEffect(() => {
    const { t, td, locale, famille, prix, nom } = entree.current;
    const c = refC.current;
    const cp = refP.current;
    const boite = refBoite.current;
    const x = c?.getContext('2d');
    const xp = cp?.getContext('2d');
    if (!c || !cp || !boite || !x || !xp) return;
    const textes: TextesConstellation = {
      famille: `${t('tendance')} · ${td(libelleFamille(famille || null)).toLowerCase()}`,
      aVenir: td('À venir'),
      risque: {
        eleve: t('risque_prix_eleve'),
        moyen: t('risque_prix_moyen'),
        faible: t('risque_prix_faible'),
        inconnu: t('risque_prix_a_chiffrer'),
      },
      surUnAn: t('sur_un_an'),
      colonnes: [
        [t('colonne_tendance'), t('colonne_tendance_s')],
        [t('colonne_notes'), t('colonne_notes_s')],
        [t('colonne_matieres'), t('colonne_matieres_s')],
        [t('colonne_prix'), t('colonne_prix_s')],
      ],
      legende: [
        t('legende_notes'),
        t('legende_matieres'),
        t('legende_prix'),
        t('legende_passees'),
        t('legende_autres'),
      ],
      pied: (n) => t('pied_constellation', { n: n.toLocaleString(locale) }),
      hubs: {
        notes_gourmandes: t('hub_notes_gourmandes'),
        matieres: t('hub_matieres'),
        prix: t('hub_prix'),
        notes_fruitees: t('hub_notes_fruitees'),
        notes_vertes: t('hub_notes_vertes'),
        notes_florales: t('hub_notes_florales'),
        tendances_passees: t('hub_tendances_passees'),
        autres_matieres: t('hub_autres_matieres'),
      },
      illustration: t('illustration'),
    };
    const s = creerConstellation(
      x,
      xp,
      {
        tendance: nom,
        famille: famille || null,
        prix: prix
          ? {
              nom: prix.nom,
              valeurDebut: prix.valeurDebut ?? null,
              valeurFin: prix.valeurFin ?? null,
              unite: prix.unite ?? null,
              variationPct: prix.variationPct ?? null,
              source: prix.source,
            }
          : null,
      },
      textes,
      mouvementReduit(),
      setEtape,
    );
    scene.current = s;
    const preparer = () => {
      const a = ajusterCanvas(c);
      ajusterCanvas(cp);
      if (a) s.taille(a.w, a.h);
    };
    preparer();
    s.rejouer();
    let raf = 0;
    const boucle = (now: number) => {
      s.image(now);
      raf = requestAnimationFrame(boucle);
    };
    raf = requestAnimationFrame(boucle);
    const obs = new ResizeObserver(preparer);
    obs.observe(c);
    let depart: { x: number; y: number } | null = null;
    const bouger = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      s.pointeur(e.clientX - r.left, e.clientY - r.top);
      if (depart) s.glisser(e.clientX - depart.x, e.clientY - depart.y, false);
    };
    const presser = (e: PointerEvent) => {
      depart = { x: e.clientX, y: e.clientY };
      s.glisser(0, 0, true);
      boite.setPointerCapture(e.pointerId);
    };
    const lacher = () => {
      depart = null;
      s.lacher();
    };
    const sortie = () => s.sortie();
    boite.addEventListener('pointermove', bouger);
    boite.addEventListener('pointerdown', presser);
    boite.addEventListener('pointerleave', sortie);
    addEventListener('pointerup', lacher);
    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
      boite.removeEventListener('pointermove', bouger);
      boite.removeEventListener('pointerdown', presser);
      boite.removeEventListener('pointerleave', sortie);
      removeEventListener('pointerup', lacher);
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    scene.current?.mode(mode);
  }, [mode]);

  const colonnes = [
    [t('colonne_tendance'), false],
    [t('colonne_notes'), notesAVenir],
    [t('colonne_matieres'), notesAVenir],
    [t('colonne_prix'), !prix],
  ] as const;

  const lignes = lignesPrix(analyse.chaine);
  const ref = lignes.find((l) => l.reference) ?? null;
  const notes = analyse.chaine?.notes.map((n) => n.nom) ?? [];
  const matieres = analyse.chaine?.matieres.map((m) => m.nom) ?? [];
  const substitut = analyse.chaine?.substituts?.[0]?.substitut ?? null;
  const aVenir = td('À venir');
  const nombre = (n: number) =>
    n.toLocaleString(locale, { maximumFractionDigits: 2 });
  const pourcent = (v: number) =>
    `${v > 0 ? '+' : ''}${v.toLocaleString(locale, { maximumFractionDigits: 1 })} %`;
  const allerAuPrix = () => {
    const el = refPrix.current;
    if (!el) return;
    el.scrollIntoView({
      block: 'center',
      behavior: mouvementReduit() ? 'auto' : 'smooth',
    });
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 1600);
  };
  const ouvrirRejeu = () => {
    setRejeuOuvert(true);
    requestAnimationFrame(() =>
      refRejeu.current?.scrollIntoView({
        block: 'start',
        behavior: mouvementReduit() ? 'auto' : 'smooth',
      }),
    );
  };

  return (
    <>
      <div className="head">
        <div>
          <div className="eyebrow" id="cEye">
            {t('traduction_olfactive')} · {analyse.perimetre.tendance.nom}
          </div>
          <h2 className="t">{t('tr_titre')}</h2>
          <p className="lede">{t('tr_lede')}</p>
          {/* Ce qu'on goûte, ce qu'on achète, ce que ça coûte (maquette finale) */}
          <div className="cread" id="cRead">
            <div>
              <b className="k">1 · {t('tr_gouter')}</b>
              <span>
                {notes.length ? (
                  <>
                    {t('tr_gouter_texte', { n: notes.length })}{' '}
                    <em>{notes.join(', ')}</em>.
                  </>
                ) : (
                  t('tr_gouter_a_venir')
                )}
              </span>
            </div>
            <div>
              <b className="k">2 · {t('tr_acheter')}</b>
              <span>
                {matieres.length ? (
                  <>
                    {t('tr_acheter_texte')} <em>{matieres.join(', ')}</em>.
                  </>
                ) : (
                  t('tr_acheter_a_venir')
                )}
                {substitut && ` ${t('tr_si_manque', { substitut })}`}
              </span>
            </div>
            <div
              role="button"
              tabIndex={0}
              style={{ cursor: 'pointer' }}
              onClick={allerAuPrix}
              onKeyDown={(e) =>
                (e.key === 'Enter' || e.key === ' ') && allerAuPrix()
              }
            >
              <b className="k">3 · {t('tr_couter')}</b>
              <span>
                {ref && ref.debut !== null && ref.fin !== null ? (
                  <>
                    {t('tr_couter_texte', {
                      matiere: ref.matiere,
                      debut: nombre(ref.debut),
                      fin: nombre(ref.fin),
                      unite: ref.unite ?? '',
                    })}{' '}
                    {ref.variation !== null && (
                      <span className="hi">{pourcent(ref.variation)}</span>
                    )}{' '}
                    {ref.risque && t(`tr_risque_${ref.risque}` as const)}.{' '}
                    {t('tr_detail_plus_bas')}
                  </>
                ) : (
                  t('tr_couter_a_venir')
                )}
              </span>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div className="seg" role="group" aria-label={t('vue')}>
            <button
              type="button"
              aria-pressed={mode === 'galaxy'}
              onClick={() => setMode('galaxy')}
            >
              {t('constellation')}
            </button>
            <button
              type="button"
              aria-pressed={mode === 'read'}
              onClick={() => setMode('read')}
            >
              {t('lecture_detaillee')}
            </button>
          </div>
          <button
            type="button"
            className="btn ghost"
            id="replayConst"
            onClick={() => scene.current?.rejouer()}
          >
            {t('rejouer_le_sillage')}
          </button>
        </div>
      </div>

      {/* US-56 : le volet Rejouer se replie pour laisser la place à la lecture */}
      <div
        className={`split${replie ? ' one' : ''}`}
        style={{
          gridTemplateColumns: replie
            ? 'minmax(0,1fr) 52px'
            : 'minmax(0,1fr) 300px',
        }}
      >
        <div className="pane" id="pnRead">
          <div className="pane-body">
            <div className="prog" id="prog">
              {colonnes.map(([nom, manque], i) => (
                <span
                  key={nom}
                  className={i === 0 || (i === 3 && etape >= 3) ? 'on' : ''}
                >
                  {nom}
                  {manque && ` · ${aVenir}`}
                </span>
              ))}
            </div>
            <div className="constwrap">
              <div
                className="box constbox"
                ref={refBoite}
                style={{ cursor: 'grab', touchAction: 'none' }}
              >
                <canvas id="c-const-p" ref={refP} aria-hidden="true" />
                <canvas
                  id="c-const"
                  ref={refC}
                  aria-label={t('constellation_aria')}
                />
              </div>
            </div>
            <div className="readline">
              <span>
                {t('readline_constellation')}{' '}
                <span className="ph">{t('illustration')}</span>
              </span>
              {prix && (
                <button
                  type="button"
                  className="src"
                  onClick={() => {
                    setSourceOuverte(true);
                    allerAuPrix();
                  }}
                >
                  {prix.source}
                </button>
              )}
            </div>
          </div>
        </div>
        <div
          className={`pane${replie ? ' collapsed' : ''}`}
          id="pnRep"
          data-side="right"
          data-name={t('tr_rejouer')}
        >
          <div className="pane-h">
            <span className="pt eyebrow">{t('tr_rejouer')}</span>
            <button
              className="pane-t"
              type="button"
              aria-expanded={!replie}
              title={t(replie ? 'tr_afficher_panneau' : 'tr_masquer_panneau')}
              aria-label={t(
                replie ? 'tr_afficher_panneau' : 'tr_masquer_panneau',
              )}
              onClick={() => setReplie((r) => !r)}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="16" rx="3" />
                <path d="M15 4v16" />
              </svg>
            </button>
          </div>
          <div className="pane-body">
            <button
              className="mini"
              id="miniRep"
              type="button"
              aria-expanded={rejeuOuvert}
              onClick={ouvrirRejeu}
            >
              <div className="h">
                <b
                  style={{
                    display: 'inline-flex',
                    gap: 7,
                    alignItems: 'center',
                  }}
                >
                  <i
                    className="dot"
                    style={{
                      background: `rgb(${couleurFamille(famille || null)})`,
                    }}
                  />
                  {analyse.perimetre.tendance.nom}
                </b>
                <span className="note">
                  {courbe ? t('n_mois', { n: courbe.periodeMois }) : aVenir}
                </span>
              </div>
              {courbe?.pays[0] && (
                <MiniCourbe
                  serie={courbe.pays[0]}
                  teinte={couleurFamille(famille || null)}
                />
              )}
              <span className="note">{t('tr_rejouer_note')}</span>
              <span className="more2">
                {t('tr_vue_detaillee')} <span aria-hidden="true">›</span>
              </span>
            </button>
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => setRejeuAnalyse(true)}
            >
              {t('rejouer_lanalyse')}
            </button>
          </div>
        </div>
      </div>

      {rejeuOuvert && (
        <div ref={refRejeu}>
          <Rejeu
            courbe={courbe}
            famille={famille}
            curseur={curseur}
            onCurseur={setCurseur}
          />
        </div>
      )}

      {/* US-62, US-54 : le prix au kilo, matière par matière, et ses années */}
      <div className="card prtab" id="priceTbl" ref={refPrix}>
        <div className="ph">
          <div>
            <span className="eyebrow">{t('tr_couter')}</span>
            <h3>
              {t(
                lignes.some((l) => l.unite && !/kg|kilo/i.test(l.unite))
                  ? 'tr_prix_titre_matiere'
                  : 'tr_prix_titre',
              )}
            </h3>
          </div>
          {ref?.source && (
            <button
              type="button"
              className="src"
              aria-expanded={sourceOuverte}
              onClick={() => setSourceOuverte((o) => !o)}
            >
              {ref.source}
            </button>
          )}
        </div>
        {lignes.length === 0 ? (
          <p className="note" style={{ margin: 0 }}>
            {t('tr_prix_a_venir')}
          </p>
        ) : (
          <>
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>{t('tr_matiere_origine')}</th>
                    <th className="r">{ref?.du ?? t('tr_debut_periode')}</th>
                    <th className="r">{ref?.au ?? t('tr_fin_periode')}</th>
                    <th className="r">{t('tr_en_un_an')}</th>
                    <th>{t('tr_risque')}</th>
                  </tr>
                </thead>
                <tbody>
                  {lignes.map((l, k) => (
                    <tr key={`${l.matiere}-${k}`}>
                      <td>
                        <b>{l.matiere}</b>
                        {l.origine && ` · ${td(l.origine)}`}
                        {l.reference && (
                          <span className="ref">{t('tr_prix_reference')}</span>
                        )}
                        {l.substitut && (
                          <span className="subs">{t('tr_substitut')}</span>
                        )}
                      </td>
                      <td className="r">
                        {l.debut === null ? (
                          aVenir
                        ) : (
                          <span title={l.du ?? undefined}>
                            {nombre(l.debut)}
                            {l.du && l.du !== ref?.du && (
                              <small className="note"> · {l.du}</small>
                            )}
                          </span>
                        )}
                      </td>
                      <td className="r">
                        {l.fin === null ? (
                          aVenir
                        ) : (
                          <b title={l.au ?? undefined}>
                            {nombre(l.fin)}
                            {l.au && l.au !== ref?.au && (
                              <small className="note"> · {l.au}</small>
                            )}
                          </b>
                        )}
                      </td>
                      <td className="r">
                        {l.variation === null ? aVenir : pourcent(l.variation)}
                      </td>
                      <td>
                        {l.risque ? (
                          <span
                            className={`chip ${l.risque === 'eleve' ? 'risk' : l.risque === 'moyen' ? 'wait' : 'go'}`}
                          >
                            {t(`tr_niveau_${l.risque}` as const)}
                          </span>
                        ) : (
                          <span className="note">{aVenir}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {sourceOuverte && ref?.source && (
              <div className="kfig">
                <span className="kl">{t('ag_source')}</span>
                <b>{ref.source}</b>
                {ref.detail && <p style={{ margin: 0 }}>{ref.detail}</p>}
                {lienSource(ref.source) && (
                  <a
                    href={lienSource(ref.source) ?? undefined}
                    target="_blank"
                    rel="noreferrer"
                    className="lnk"
                  >
                    {t('ag_ouvrir_source')} ↗
                  </a>
                )}
              </div>
            )}
            {ref && (
              <p className="note" style={{ margin: 0 }}>
                {t('tr_reference_note', {
                  matiere: ref.matiere,
                  unite: ref.unite ?? '',
                })}
              </p>
            )}
          </>
        )}
      </div>

      <div className="foot">
        <Link href={`/analyses/${analyse.id}/verdict`} className="btn">
          {t('voir_le_verdict')}
        </Link>
      </div>
      {rejeuAnalyse && (
        <Rejouer analyse={analyse} onFermer={() => setRejeuAnalyse(false)} />
      )}
    </>
  );
}

// La courbe du pays de départ, en aperçu : une seule série, jamais moyennée
function MiniCourbe({ serie, teinte }: { serie: Serie; teinte: string }) {
  const pts = serie.points;
  if (pts.length < 2) return null;
  const max = Math.max(...pts.map((p) => p.indice), 1);
  const xy = pts.map(
    (p, i) =>
      `${((i / (pts.length - 1)) * 300).toFixed(1)},${(120 - (p.indice / max) * 110).toFixed(1)}`,
  );
  return (
    <svg
      className="spark"
      viewBox="0 0 300 130"
      preserveAspectRatio="none"
      role="img"
      aria-label={serie.nomPays}
    >
      <polygon
        points={`0,130 ${xy.join(' ')} 300,130`}
        fill={`rgba(${teinte},.18)`}
      />
      <polyline
        points={xy.join(' ')}
        fill="none"
        stroke={`rgb(${teinte})`}
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

// « Rejouer le passé » : les vraies courbes par pays, jamais additionnées
function Rejeu({
  courbe,
  famille,
  curseur,
  onCurseur,
}: {
  courbe: Courbe | null;
  famille: string;
  curseur: number;
  onCurseur: (i: number) => void;
}) {
  const t = useTranslations();
  const td = useTd();
  const locale = useLocale();
  const ref = useRef<HTMLCanvasElement>(null);
  const m = useMemo(() => (courbe ? mois(courbe) : []), [courbe]);
  const i = curseur < 0 ? m.length - 1 : Math.min(curseur, m.length - 1);
  const col = couleurFamille(famille || null);

  useEffect(() => {
    const c = ref.current;
    const q = c?.getContext('2d');
    if (!c || !q || !courbe || !m.length) return;
    const taille = ajusterCanvas(c);
    if (!taille) return;
    const { w, h } = taille;
    q.clearRect(0, 0, w, h);
    const X = (k: number) => (k / Math.max(1, m.length - 1)) * w;
    const Y = (v: number) => h - 6 - (v / 100) * (h - 16);
    m.forEach((mm, k) => {
      if (!mm.endsWith('-01')) return;
      q.strokeStyle = '#EEF0F4';
      q.beginPath();
      q.moveTo(X(k), 0);
      q.lineTo(X(k), h);
      q.stroke();
      q.fillStyle = '#A8ACB8';
      q.font = '10px "IBM Plex Mono",monospace';
      q.fillText(mm.slice(0, 4), X(k) + 3, 10);
    });
    const tracer = (series: Courbe['pays'], rvb: string) => {
      for (const s of series) {
        const pts = m.map(
          (mm) => s.points.find((p) => p.date === mm)?.indice ?? null,
        );
        q.beginPath();
        let st = false;
        pts.forEach((v, k) => {
          if (k > i || v === null) return;
          if (st) q.lineTo(X(k), Y(v));
          else q.moveTo(X(k), Y(v));
          st = true;
        });
        q.strokeStyle = `rgba(${rvb},.9)`;
        q.lineWidth = 1.6;
        q.stroke();
        q.beginPath();
        st = false;
        pts.forEach((v, k) => {
          if (k < i || v === null) return;
          if (st) q.lineTo(X(k), Y(v));
          else q.moveTo(X(k), Y(v));
          st = true;
        });
        q.strokeStyle = `rgba(${rvb},.2)`;
        q.setLineDash([3, 4]);
        q.stroke();
        q.setLineDash([]);
      }
    };
    if (courbe.comparaison) tracer(courbe.comparaison.pays, ETEINT);
    tracer(courbe.pays, col);
    q.strokeStyle = '#171A21';
    q.lineWidth = 1.2;
    q.beginPath();
    q.moveTo(X(i), 0);
    q.lineTo(X(i), h);
    q.stroke();
  }, [courbe, i, m, col]);

  if (!courbe)
    return (
      <div className="replay">
        <p className="note" style={{ margin: 0 }}>
          {t('courbes_indisponibles')}
        </p>
      </div>
    );

  const etat = m[i] ? etatAu(courbe, m[i]) : null;

  return (
    <div className="replay">
      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <b>{t('rejouer_le_passe')}</b>
          <span className="mono" style={{ fontSize: 13 }}>
            {m[i] && libelleMois(m[i], locale)}
          </span>
        </div>
        <canvas ref={ref} aria-label={t('courbes_aria')} />
        <label htmlFor="rSlider" className="note">
          {t('faites_glisser_le_curseur')}
        </label>
        <input
          type="range"
          id="rSlider"
          min={0}
          max={Math.max(0, m.length - 1)}
          value={i}
          onChange={(e) => onCurseur(Number(e.target.value))}
        />
      </div>
      <div className="rstat">
        <div>
          <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <i className="dot" style={{ background: `rgb(${col})` }} />
            {t('pays_suivis', { n: courbe.pays.length })}
          </span>
          {etat && (
            <span className={`chip ${etat.chip}`}>
              {t('phase_m3', { libelle: td(etat.libelle), n: etat.pays })}
            </span>
          )}
        </div>
        {courbe.comparaison && (
          <div>
            <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <i className="dot" style={{ background: `rgb(${ETEINT})` }} />
              {courbe.comparaison.nom}
            </span>
            <span className="chip off">{courbe.comparaison.raison}</span>
          </div>
        )}
        <p className="note" style={{ margin: 0 }}>
          {courbe.avertissement}
        </p>
      </div>
    </div>
  );
}
