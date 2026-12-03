'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from '@/i18n/navigation';
import { apiGet } from '@/lib/api';
import type { Analyse } from '@/lib/analyse';
import { mouvementReduit } from '@/lib/canvas-anime';
import { couleurFamille, libelleFamille } from '@/lib/famille';
import { ficheDePrix } from '@/lib/fiche-source';
import { ajusterCanvas, FAMILLES_RVB } from '@/lib/poudre';
import { aUnPrixChiffre, lignesPrix } from '@/lib/prix';
import { avecSerieLongue, CODE_MEDIANE, maillonPrix } from '@/lib/maquette';
import { useMaquette } from '@/lib/use-maquette';
import { etatAu, libelleMois, type Courbe } from '@/lib/rejeu';
import {
  chiffresRejeu,
  choixPoignee,
  dessinerMini,
  dessinerRejeu,
  frise,
  valeursSur,
  type SerieRejeu,
} from '@/lib/scene-rejeu';
import {
  creerSceneTraduction,
  type SceneTraduction,
} from '@/lib/scene-traduction';
import { useTd } from '@/lib/traduction';
import { useOuvrirSource } from '../../tiroir-source';

// Le tableau des prix, centré et mis en évidence (openPrice de la maquette)
function montrerPrix(el: HTMLElement | null) {
  if (!el) return;
  el.scrollIntoView({
    block: 'center',
    behavior: mouvementReduit() ? 'auto' : 'smooth',
  });
  el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 1600);
}

// Étape 3 · Traduction olfactive de la maquette finale (#v-constellation) :
// la lecture animée tendance → notes → matières → prix, le volet « Rejouer »
// et le prix matière par matière. Les données viennent du service Data
// (ADR 0017) ; ce qu'il ne donne pas encore reste « À venir ».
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
  const ouvrirSource = useOuvrirSource();
  const refC = useRef<HTMLCanvasElement>(null);
  const refP = useRef<HTMLCanvasElement>(null);
  const refBoite = useRef<HTMLDivElement>(null);
  const refMini = useRef<HTMLCanvasElement>(null);
  const refPrix = useRef<HTMLDivElement>(null);
  const refRejeu = useRef<HTMLDivElement>(null);
  const scene = useRef<SceneTraduction | null>(null);
  const [etape, setEtape] = useState(0);
  const [courbe, setCourbe] = useState<Courbe | null>(null);
  const [replie, setReplie] = useState(false);
  const [rejeuOuvert, setRejeuOuvert] = useState(false);
  const slug = analyse.perimetre.tendance.slug;
  const nom = td(analyse.perimetre.tendance.nom);
  const chaine = analyse.chaine;
  // Chiffres réels de la Data (contrat maquette v0.4.0) : cours FRED en repli
  const maquette = useMaquette().get(slug);
  const prix =
    (maquette && !aUnPrixChiffre(chaine) ? maillonPrix(maquette) : null) ??
    chaine?.prix[0] ??
    null;
  const notes = useMemo(() => chaine?.notes.map((n) => n.nom) ?? [], [chaine]);
  const matieres = useMemo(
    () => chaine?.matieres.map((m) => m.nom) ?? [],
    [chaine],
  );
  const substitut = chaine?.substituts?.[0]?.substitut ?? null;
  const lignes = lignesPrix(chaine, maquette);
  // Rejouer : la vraie série depuis 2019 (médiane des pays), puis chaque pays
  const courbeRejeu = maquette
    ? avecSerieLongue(courbe, maquette, t('mq_mediane_pays'))
    : courbe;
  const ref = lignes.find((l) => l.reference) ?? null;
  const fam = (famille || null) as keyof typeof FAMILLES_RVB | null;
  const famLib = td(libelleFamille(famille || null)).toLowerCase();
  const aVenir = td('À venir');
  const nombre = (n: number) =>
    n.toLocaleString(locale, { maximumFractionDigits: 2 });
  const pourcent = (v: number) =>
    `${v > 0 ? '+' : ''}${v.toLocaleString(locale, { maximumFractionDigits: 1 })} %`;
  const unite = ref?.unite ?? '';

  useEffect(() => {
    apiGet<Courbe>(`/tendances/${encodeURIComponent(slug)}/courbe`)
      .then(setCourbe)
      .catch(() => setCourbe(null));
  }, [slug]);

  // Textes et données lus par la scène à son ouverture
  const entree = useRef({ t, td, locale });
  useEffect(() => {
    entree.current = { t, td, locale };
  });

  useEffect(() => {
    const { t } = entree.current;
    const c = refC.current;
    const cp = refP.current;
    const boite = refBoite.current;
    const x = c?.getContext('2d');
    const xp = cp?.getContext('2d');
    if (!c || !cp || !boite || !x || !xp) return;
    const reduit = mouvementReduit();
    const s = creerSceneTraduction(
      x,
      xp,
      {
        nom,
        famille: fam,
        eteinte: false,
        notes,
        matieres,
        substitut,
        prix:
          prix && prix.valeurDebut != null && prix.valeurFin != null
            ? {
                debut: prix.valeurDebut.toLocaleString(locale),
                fin: prix.valeurFin.toLocaleString(locale),
                unite: prix.unite ?? '',
                variation: prix.variationPct ?? null,
                reference: prix.origine
                  ? `${prix.nom} · ${prix.origine}`
                  : prix.nom,
              }
            : null,
      },
      {
        colonnes: [
          [t('colonne_tendance'), t('colonne_tendance_s')],
          [t('colonne_notes'), t('colonne_notes_s')],
          [t('colonne_matieres'), t('colonne_matieres_s')],
          [t('colonne_prix'), t('colonne_prix_s')],
        ],
        familles: {
          gourmand: t('fam_gourmand_maj'),
          fruite: t('fam_fruite_maj'),
          vert: t('fam_vert_maj'),
          floral: t('fam_floral_maj'),
        },
        sousTitre: `${t('tendance')} · ${famLib}`,
        risque: {
          eleve: t('risque_prix_eleve'),
          moyen: t('risque_prix_moyen'),
          faible: t('risque_prix_faible'),
        },
        surUnAn: (v) =>
          t('tr_carte_sur_un_an', { unite: prix?.unite ?? '', v }),
        reference: (m) => t('tr_carte_reference', { matiere: m }),
        voirPrix: t('tr_carte_voir_prix'),
        parcourt: t('tr_parcourt'),
        substitut: t('tr_substitut').toLowerCase(),
        defileNotes: t('tr_defile_notes').split('|'),
        defileMatieres: t('tr_defile_matieres').split('|'),
      },
      reduit,
      setEtape,
    );
    scene.current = s;
    const preparer = () => {
      boite.style.height = `${s.hauteur()}px`;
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
    obs.observe(boite);
    // La carte prix du canvas mène au tableau (US-62)
    const dans = (e: MouseEvent) => {
      const r = c.getBoundingClientRect();
      const p = s.carte();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      return (
        !!p && px >= p.x && px <= p.x + p.w && py >= p.y && py <= p.y + p.h
      );
    };
    const clic = (e: MouseEvent) =>
      dans(e) && montrerPrix(document.getElementById('priceTbl'));
    const survol = (e: MouseEvent) => {
      const on = dans(e);
      s.survol(on);
      boite.style.cursor = on ? 'pointer' : 'default';
    };
    const sortie = () => s.survol(false);
    boite.addEventListener('click', clic);
    boite.addEventListener('mousemove', survol);
    boite.addEventListener('mouseleave', sortie);
    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
      s.fin();
      boite.removeEventListener('click', clic);
      boite.removeEventListener('mousemove', survol);
      boite.removeEventListener('mouseleave', sortie);
    };
  }, [nom, fam, famLib, notes, matieres, substitut, prix, locale]);

  // La série du pays de départ, en aperçu sur un an (c-mini)
  const serieMini = useMemo<SerieRejeu | null>(() => {
    const s = courbe?.pays[0];
    if (!courbe || !s) return null;
    const f = frise(courbe);
    return {
      nom: s.nomPays,
      col: couleurFamille(famille || null),
      valeurs: valeursSur(s.points, f),
    };
  }, [courbe, famille]);
  useEffect(() => {
    const c = refMini.current;
    if (!c || !serieMini || !courbe) return;
    const fm = frise(courbe);
    const dessiner = () => {
      const a = ajusterCanvas(c);
      const x = c.getContext('2d');
      if (!a || !x) return;
      const n = fm.length;
      dessinerMini(
        x,
        a.w,
        a.h,
        serieMini,
        libelleMois(fm[Math.max(0, n - 13)], locale),
        libelleMois(fm[n - 1], locale),
      );
    };
    dessiner();
    const obs = new ResizeObserver(dessiner);
    obs.observe(c);
    return () => obs.disconnect();
  }, [serieMini, courbe, locale, replie]);

  const ouvrirRejeu = () => {
    setRejeuOuvert(true);
    requestAnimationFrame(() => {
      const el = refRejeu.current;
      if (el)
        scrollTo({
          top: el.getBoundingClientRect().top + scrollY - 140,
          behavior: mouvementReduit() ? 'auto' : 'smooth',
        });
    });
  };
  const sourcePrix = () =>
    prix &&
    ouvrirSource(
      ficheDePrix(prix, {
        evolution: t('src_evolution'),
        origine: t('src_origine'),
        periode: t('src_periode'),
        type: t('src_prix_marches'),
      }),
    );

  const colonnes = [
    t('colonne_tendance'),
    t('colonne_notes_court'),
    t('colonne_matieres_court'),
    t('colonne_prix_court'),
  ];

  return (
    <>
      <div className="head">
        <div>
          <div className="eyebrow" id="cEye">
            {t('traduction_olfactive')} · {nom.toLowerCase()}
          </div>
          <h2 className="t">{t('tr_titre')}</h2>
          <p className="lede">{t('tr_lede')}</p>
          <div className="cread" id="cRead">
            <div>
              <b className="k">1 · {t('tr_gouter')}</b>
              <span>
                {notes.length ? (
                  <>
                    <em>{nom}</em>{' '}
                    {t('tr_gouter_texte', {
                      n: notes.length,
                      famille: famLib,
                    })}{' '}
                    <em>{notes.join(', ')}</em>.
                  </>
                ) : (
                  <>
                    <em>{nom}</em> · {t('tr_gouter_a_venir')}
                  </>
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
            <div>
              <b className="k">3 · {t('tr_couter')}</b>
              <span>
                {ref && ref.debut !== null && ref.fin !== null ? (
                  <>
                    {t('tr_couter_texte', {
                      matiere: ref.origine
                        ? `${ref.matiere} · ${td(ref.origine)}`
                        : ref.matiere,
                      debut: nombre(ref.debut),
                      fin: nombre(ref.fin),
                      unite,
                    })}{' '}
                    {ref.variation !== null && (
                      <span className="hi">{pourcent(ref.variation)}</span>
                    )}{' '}
                    {t('tr_en_un_an').toLowerCase()}.{' '}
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
        <button
          className="btn ghost"
          id="replayConst"
          type="button"
          onClick={() => scene.current?.rejouer()}
        >
          {t('rejouer_le_sillage')}
        </button>
      </div>

      {/* US-56 : volet Rejouer repliable, comme la barre latérale d'Arc */}
      <div
        className={`split${replie ? ' one' : ''}`}
        data-cols="minmax(0,1fr)|300px"
        style={{
          gridTemplateColumns: replie
            ? 'minmax(0,1fr) 52px'
            : 'minmax(0,1fr) 300px',
        }}
      >
        <div className="pane" id="pnRead">
          <div className="pane-body">
            <div className="prog" id="prog">
              {colonnes.map((c, i) => (
                <span key={c} className={i <= etape ? 'on' : undefined}>
                  {c}
                </span>
              ))}
            </div>
            <div className="constwrap">
              <div className="box constbox" ref={refBoite}>
                <canvas id="c-const-p" ref={refP} aria-hidden="true" />
                <canvas
                  id="c-const"
                  ref={refC}
                  aria-label={t('tr_canvas_aria', { nom: nom.toLowerCase() })}
                />
              </div>
            </div>
            <div className="readline">
              <span>{t('readline_constellation')}</span>
              <button
                type="button"
                className="src"
                data-src="ft"
                disabled={!prix}
                onClick={sourcePrix}
              >
                {t('src_prix_marches')}
              </button>
            </div>
          </div>
        </div>
        <div
          className={`pane${replie ? ' collapsed' : ''}`}
          id="pnRep"
          data-side="right"
          data-name={t('tr_rejouer').toLowerCase()}
          onClick={(e) => {
            if (replie && !(e.target as Element).closest('.pane-t'))
              setReplie(false);
          }}
        >
          <div className="pane-h">
            <span className="pt eyebrow">{t('tr_rejouer')}</span>
            <button
              className="pane-t"
              type="button"
              aria-expanded={!replie}
              title={t(replie ? 'tr_afficher_panneau' : 'tr_masquer_panneau')}
              aria-label={`${t(replie ? 'tr_afficher' : 'tr_masquer')} : ${t('tr_rejouer').toLowerCase()}`}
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
              aria-haspopup="dialog"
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
                    id="miniDot"
                    style={{
                      background: `rgb(${couleurFamille(famille || null)})`,
                    }}
                  />
                  <span id="miniName">{nom}</span>
                </b>
                <span className="note">{t('tr_12_derniers_mois')}</span>
              </div>
              {serieMini ? (
                <canvas
                  id="c-mini"
                  ref={refMini}
                  aria-label={t('tr_mini_aria')}
                />
              ) : (
                <span className="note">{aVenir}</span>
              )}
              <span className="note">{t('tr_rejouer_note')}</span>
              <span className="more2">
                {t('tr_vue_detaillee')} <span aria-hidden="true">›</span>
              </span>
            </button>
          </div>
        </div>
      </div>

      {rejeuOuvert && (
        <div ref={refRejeu}>
          <RejeuTendance
            key={courbeRejeu ? frise(courbeRejeu).length : 0}
            courbe={courbeRejeu}
            nom={nom}
            famille={famille}
            onFermer={() => setRejeuOuvert(false)}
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
              data-src="ft"
              onClick={sourcePrix}
            >
              {ref.source}
              {ref.au && ` · ${ref.au}`}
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
                    <th className="r">
                      {ref?.du
                        ? libelleMois(ref.du, locale)
                        : t('tr_debut_periode')}
                    </th>
                    <th className="r">
                      {ref?.au
                        ? libelleMois(ref.au, locale)
                        : t('tr_fin_periode')}
                    </th>
                    <th className="r">{t('tr_en_un_an')}</th>
                    <th>{t('tr_risque')}</th>
                  </tr>
                </thead>
                <tbody>
                  {lignes.map((l, k) => (
                    <tr key={`${l.matiere}-${k}`}>
                      <td>
                        <b>
                          {l.matiere}
                          {l.origine && ` · ${td(l.origine)}`}
                        </b>
                        {l.reference && (
                          <span className="ref">{t('tr_prix_reference')}</span>
                        )}
                        {l.substitut && (
                          <span className="subs">{t('tr_substitut')}</span>
                        )}
                      </td>
                      <td className="r">
                        {l.debut === null ? aVenir : nombre(l.debut)}
                      </td>
                      <td className="r">
                        {l.fin === null ? aVenir : <b>{nombre(l.fin)}</b>}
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
            {ref && (
              <p className="note" style={{ margin: 0 }}>
                {t('tr_reference_note', {
                  prix:
                    ref.fin === null ? aVenir : `${nombre(ref.fin)} ${unite}`,
                  matiere: ref.origine
                    ? `${ref.matiere} · ${td(ref.origine)}`
                    : ref.matiere,
                })}
              </p>
            )}
          </>
        )}
      </div>

      {maquette && <p className="mention-donnees">{t('mq_mention')}</p>}

      <div className="foot">
        <Link href={`/analyses/${analyse.id}/verdict`} className="btn">
          {t('voir_le_verdict')}
        </Link>
      </div>
    </>
  );
}

// « Rejouer la tendance » de la maquette (#rModal, déplié dans la page) :
// période, indicateur, marché, comparaison, quatre chiffres, courbe c-rp et
// double curseur. Une série par pays : le marché choisit le pays (US-55).
function RejeuTendance({
  courbe,
  nom,
  famille,
  onFermer,
}: {
  courbe: Courbe | null;
  nom: string;
  famille: string;
  onFermer: () => void;
}) {
  const t = useTranslations();
  const td = useTd();
  const locale = useLocale();
  const refC = useRef<HTMLCanvasElement>(null);
  const fermer = useRef<HTMLButtonElement>(null);
  const f = useMemo(() => (courbe ? frise(courbe) : []), [courbe]);
  const M = Math.max(0, f.length - 1);
  const [F, setF] = useState(Math.max(0, M - 12));
  const [a, setA] = useState(Math.max(0, M - 12));
  const [m, setM] = useState(M);
  const [ind, setInd] = useState<'search' | 'launch' | 'price'>('search');
  const [pays, setPays] = useState(0);
  const [cmp, setCmp] = useState<'ref' | 'none'>('ref');
  const glisse = useRef<'debut' | 'fin' | null>(null);

  useEffect(() => {
    fermer.current?.focus();
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && onFermer();
    addEventListener('keydown', echap);
    return () => removeEventListener('keydown', echap);
  }, [onFermer]);

  const serie = courbe?.pays[pays];
  const series: SerieRejeu[] =
    ind === 'search' && courbe && serie
      ? [
          {
            nom: `${nom} · ${td(serie.nomPays)}`,
            col: couleurFamille(famille || null),
            valeurs: valeursSur(serie.points, f),
          },
          ...(cmp === 'ref' && courbe.comparaison?.pays[0]
            ? [
                {
                  nom: courbe.comparaison.nom,
                  col: '150,156,172',
                  valeurs: valeursSur(courbe.comparaison.pays[0].points, f),
                },
              ]
            : []),
        ]
      : [];
  const ch = series[0] ? chiffresRejeu(series[0], a, m) : null;
  const etat = courbe && f[m] ? etatAu(courbe, f[m]) : null;
  const lib = (i: number) => (f[i] ? libelleMois(f[i], locale) : '');
  const aVenir = td('À venir');

  useEffect(() => {
    const c = refC.current;
    if (!c) return;
    const dessiner = () => {
      const r = ajusterCanvas(c);
      const x = c.getContext('2d');
      if (!r || !x) return;
      dessinerRejeu(x, r.w, r.h, {
        series,
        F,
        M,
        a,
        m,
        unite: t('rp_unite_indice'),
        court: (i) => lib(i).replace(/ 20(\d\d)$/, ' $1'),
        long: lib,
        vide: aVenir,
      });
    };
    dessiner();
    const obs = new ResizeObserver(dessiner);
    obs.observe(c);
    return () => obs.disconnect();
  });

  const pick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const tt = (e.clientX - r.left - 54) / (r.width - 54 - 16);
    const p = choixPoignee(tt, F, M, a, m);
    if (e.type === 'pointerdown') glisse.current = p.poignee;
    if (glisse.current === 'debut') setA(Math.min(p.i, m - 1));
    else setM(Math.max(p.i, a + 1));
  };
  const k = (i: number) => ((i - F) / Math.max(1, M - F)) * 100;

  return (
    <div className="modal inl" id="rModal">
      <div className="mpanel rp" role="dialog" aria-labelledby="rmT">
        <div className="rp-h">
          <div>
            <div className="eyebrow">{t('rp_rejouer_tendance')}</div>
            <h3 id="rmT">
              <i
                className="dot"
                id="rpDot"
                style={{
                  background: `rgb(${couleurFamille(famille || null)})`,
                }}
              />
              <span id="rpName">{nom}</span>
            </h3>
            <p className="note" style={{ margin: '2px 0 0' }}>
              {t('rp_remontez')}
            </p>
          </div>
          <button className="x" id="rmClose" ref={fermer} onClick={onFermer}>
            {t('fermer')}
          </button>
        </div>
        <div className="rp-tools">
          <label className="rp-f">
            <span className="lab">{t('rp_periode')}</span>
            <select
              id="rPer"
              value={M - F}
              onChange={(e) => {
                const n = Math.min(M, Number(e.target.value));
                setF(M - n);
                setA(M - n);
                setM(M);
              }}
            >
              {[...new Set([1, 3, 6, 12, 24, 48, M])]
                .filter((n) => n > 0 && (n <= M || n === 12))
                .map((n) => (
                  <option key={n} value={Math.min(n, M)}>
                    {t('rp_n_mois', { n })}
                  </option>
                ))}
            </select>
          </label>
          <label className="rp-f">
            <span className="lab">{t('rp_indicateur')}</span>
            <select
              id="rInd"
              value={ind}
              onChange={(e) => setInd(e.target.value as typeof ind)}
            >
              <option value="search">{t('rp_recherches')}</option>
              <option value="launch">
                {t('rp_lancements')} · {aVenir}
              </option>
              <option value="price">
                {t('rp_prix')} · {aVenir}
              </option>
            </select>
          </label>
          <label className="rp-f">
            <span className="lab">{t('rp_marche')}</span>
            <select
              id="rMkt"
              value={pays}
              onChange={(e) => setPays(Number(e.target.value))}
            >
              {(courbe?.pays ?? []).map((s, i) => (
                <option key={s.code} value={i}>
                  {s.code === CODE_MEDIANE ? s.nomPays : td(s.nomPays)}
                </option>
              ))}
            </select>
          </label>
          <label className="rp-f">
            <span className="lab">{t('rp_comparer')}</span>
            <select
              id="rCmp"
              value={cmp}
              onChange={(e) => setCmp(e.target.value as typeof cmp)}
            >
              {courbe?.comparaison && (
                <option value="ref">{courbe.comparaison.nom}</option>
              )}
              <option value="none">{t('rp_aucune')}</option>
            </select>
          </label>
        </div>
        <div className="rp-kpi" id="rpKpi">
          <div>
            <span className="note">{t('rp_valeur_au', { date: lib(m) })}</span>
            <b>{ch?.valeur ?? aVenir}</b>
            <span className="note">{t('rp_unite_indice')}</span>
          </div>
          <div>
            <span className="note">{t('rp_variation')}</span>
            <b>
              {ch?.variation == null
                ? aVenir
                : `${ch.variation >= 0 ? '+' : ''}${ch.variation} %`}
            </b>
            <span className="note">
              {t('rp_du_au', { du: lib(a), au: lib(m) })}
            </span>
          </div>
          <div>
            <span className="note">{t('rp_plus_haut')}</span>
            <b>{ch?.haut ?? aVenir}</b>
            <span className="note">
              {t('rp_en', { date: lib(ch?.mHaut ?? a) })}
            </span>
          </div>
          <div>
            <span className="note">{t('rp_lecture')}</span>
            <span>
              <span className={`chip ${etat?.chip ?? 'off'}`}>
                {etat ? td(etat.libelle) : aVenir}
              </span>
            </span>
            <span className="note">{t('rp_a_cette_date')}</span>
          </div>
        </div>
        <div className="rp-chart">
          <canvas
            id="c-rp"
            ref={refC}
            aria-label={t('rp_canvas_aria')}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              pick(e);
            }}
            onPointerMove={(e) => glisse.current && pick(e)}
            onPointerUp={() => (glisse.current = null)}
          />
        </div>
        <div className="rp-time">
          <span className="mono note" id="rpFrom">
            {lib(F)}
          </span>
          <div className="dual">
            <div
              className="dual-fill"
              id="rpFill"
              style={{ left: `${k(a)}%`, width: `${k(m) - k(a)}%` }}
            />
            <input
              type="range"
              id="rpStart"
              min={F}
              max={M}
              value={a}
              aria-label={t('rp_debut_aria')}
              onChange={(e) => setA(Math.min(Number(e.target.value), m - 1))}
            />
            <input
              type="range"
              id="rpSlider"
              min={F}
              max={M}
              value={m}
              aria-label={t('rp_fin_aria')}
              onChange={(e) => setM(Math.max(Number(e.target.value), a + 1))}
            />
          </div>
          <span className="mono note">{lib(M)}</span>
        </div>
        <div className="rp-leg" id="rpLeg">
          {series.map((s, i) => (
            <span key={s.nom}>
              <i
                className={`ln${i ? ' cmp' : ''}`}
                style={{ borderColor: `rgb(${s.col})` }}
              />
              {s.nom}
            </span>
          ))}
          <span className="note">
            {courbe?.avertissement ?? ''} {t('rp_poignees')}
          </span>
        </div>
      </div>
    </div>
  );
}
