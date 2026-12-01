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
import { etatAu, libelleMois, mois, type Courbe } from '@/lib/rejeu';
import { useTd } from '@/lib/traduction';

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

  return (
    <>
      <div className="head">
        <div>
          <div className="eyebrow">
            {t('traduction_olfactive')} ·{' '}
            {analyse.perimetre.tendance.nom.toLowerCase()}
          </div>
          <h2 className="t">{t('la_constellation_des_saveurs')}</h2>
          <p className="lede">{t('lede_constellation')}</p>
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
            onClick={() => scene.current?.rejouer()}
          >
            {t('rejouer_le_sillage')}
          </button>
        </div>
      </div>

      <div className="prog">
        {colonnes.map(([nom, aVenir], i) => (
          <span
            key={nom}
            className={i === 0 || (i === 3 && etape >= 3) ? 'on' : ''}
          >
            {nom}
            {aVenir && ` · ${td('À venir')}`}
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
        {prix && <span className="src">{prix.source}</span>}
      </div>

      <Rejeu
        courbe={courbe}
        famille={famille}
        curseur={curseur}
        onCurseur={setCurseur}
      />

      <div className="foot">
        <Link href={`/analyses/${analyse.id}/verdict`} className="btn">
          {t('voir_le_verdict')}
        </Link>
      </div>
    </>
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
