'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { useTd } from '@/lib/traduction';
import { apiGet, apiPost, type TendanceResume } from '@/lib/api';
import { texteTrajet } from '@/lib/catalogue';
import {
  basculer,
  classer,
  priorite,
  TRI_PAR_DEFAUT,
  trier,
  type ColonneTri,
} from '@/lib/classement';
import { couleurFamille, ETEINT, statutTendance } from '@/lib/famille';
import { useDerniereAnalyse } from '@/lib/derniere-analyse';
import { filtrer, regionVisee, SANS_FILTRE } from '@/lib/filtres';
import { formatDate } from '@/lib/format';
import {
  pct,
  prevision,
  prixPrincipal,
  raison,
  recherches,
  sansCodeModele,
  type TendanceMaquette,
} from '@/lib/maquette';
import { useMaquette } from '@/lib/use-maquette';
import { Tri, Triv } from '../horizons';
import { BarreFiltresSillages } from './barre-filtres-sillages';
import { GlobeSillages } from './globe-sillages';

const couleur = (x: TendanceResume) =>
  x.statut === 'eteint' ? ETEINT : couleurFamille(x.famille);

// Page Tendances de la maquette finale : les 3 tendances à regarder d'abord
// (US-40), les autres côte à côte dans un tableau triable (US-41), le globe
// qui montre le trajet de la tendance survolée, sur le catalogue Data (ADR 0017)
// Toast d'accueil après l'onboarding (maquette : « Bienvenue, Constance… »)
function ToastBienvenue() {
  const t = useTranslations();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prenom = sessionStorage.getItem('sillage-bienvenue');
    const el = ref.current;
    if (!prenom || !el) return;
    sessionStorage.removeItem('sillage-bienvenue');
    el.textContent = t('ob_bienvenue', { prenom });
    el.classList.add('on');
    const id = setTimeout(() => el.classList.remove('on'), 3400);
    return () => clearTimeout(id);
  }, [t]);
  return <div className="toast" role="status" ref={ref} />;
}

export function VueSillages() {
  const t = useTranslations();
  const td = useTd();
  const locale = useLocale();
  const router = useRouter();
  const [toutes, setToutes] = useState<TendanceResume[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const derniere = useDerniereAnalyse();
  const [filtres, setFiltres] = useState(SANS_FILTRE);
  const [recherche, setRecherche] = useState('');
  const [tri, setTri] = useState(TRI_PAR_DEFAUT);
  const [survol, setSurvol] = useState<string | null>(null);
  const [indice, setIndice] = useState('');
  const [lancement, setLancement] = useState<string | null>(null);
  const maquette = useMaquette();

  useEffect(() => {
    apiGet<TendanceResume[]>('/tendances')
      .then(setToutes)
      .catch((e: Error) => setErreur(e.message));
  }, []);

  // Ouvrir une tendance lance son analyse ; la Data sert l'analyse déjà
  // calculée quand elle existe (US-39)
  async function ouvrir(x: TendanceResume) {
    if (!x.disponible) {
      setIndice(t('tendance_non_analysable', { q: x.nom }));
      return;
    }
    setLancement(x.slug);
    try {
      const { id } = await apiPost<{ id: number }>('/analyses', {
        tendance: x.slug,
      });
      router.push(`/analyses/${id}`);
    } catch (e) {
      setIndice((e as Error).message);
      setLancement(null);
    }
  }

  if (erreur) return <div className="empty view">{erreur}</div>;
  if (!toutes) return <p className="note view">{t('chargement')}</p>;

  const q = recherche.trim().toLowerCase();
  const rangs = classer(toutes);
  const visibles = trier(
    filtrer(toutes, filtres).filter(
      (x) => !q || x.nom.toLowerCase().includes(q),
    ),
    rangs,
    TRI_PAR_DEFAUT,
    maquette,
  );
  // Les 3 premières en cartes, les autres dans le tableau, sans répétition (US-41)
  const top = visibles.slice(0, 3);
  const reste = trier(visibles.slice(3), rangs, tri, maquette);
  const focus = visibles.find((x) => x.slug === survol) ?? visibles[0] ?? null;
  const miseAJour = toutes
    .map((x) => x.miseAJour)
    .filter((d): d is string => d !== null)
    .sort()
    .at(-1);
  const aVenir = td('À venir');
  const venir = <span className="note">{aVenir}</span>;
  const mq = (x: TendanceResume) => maquette.get(x.slug);
  // Cours public de la matière (FRED) ; « — » et la raison sinon
  const prixDe = (m: TendanceMaquette | undefined) => {
    const p = m ? prixPrincipal(m) : null;
    return p ? (
      <span title={`${p.nom} · ${p.periode} · ${p.source.titre}`}>
        {pct(p.variationPct, locale)}
      </span>
    ) : (
      <span className="note" title={m ? t('mq_sans_cours') : aVenir}>
        —
      </span>
    );
  };
  const sourcesDe = (m: TendanceMaquette | undefined) =>
    m ? (
      <span
        className={`chip ${m.sources.fiabilite === 'faible' ? 'risk' : m.sources.fiabilite === 'elevee' ? 'go' : 'wait'}`}
        title={m.sources.explication}
      >
        {t('tn_sources_val', {
          n: m.sources.nombreIndependantes,
          fiabilite: t(`mq_fiab_${m.sources.fiabilite}`),
        })}
      </span>
    ) : (
      venir
    );
  const max = Math.max(1, ...toutes.map((x) => priorite(x) ?? 0));

  const etiquettes = (x: TendanceResume) => {
    const s = x.statut ? statutTendance(x.statut) : null;
    return (
      <>
        {s && <span className={`chip ${s.chip}`}>{td(s.libelle)}</span>}
        {x.suivie && <span className="dtag go">{t('decision_suivie')}</span>}
      </>
    );
  };

  const entete = (cle: ColonneTri | null, libelle: string, droite = false) => (
    <th className={droite ? 'r' : undefined}>
      {cle ? (
        <button
          type="button"
          onClick={() => setTri(basculer(tri, cle))}
          aria-sort={
            tri.cle === cle
              ? tri.sens === 1
                ? 'ascending'
                : 'descending'
              : undefined
          }
        >
          {libelle}
          {tri.cle === cle ? (tri.sens === 1 ? ' ↑' : ' ↓') : ''}
        </button>
      ) : (
        libelle
      )}
    </th>
  );

  return (
    <section className="view" id="v-sillages">
      <div className="head">
        <div>
          <div className="eyebrow">
            {td('Veille en continu')}
            {miseAJour &&
              ` · ${t('donnees_au')} ${formatDate(miseAJour, locale)}`}
            {` · ${t('tn_suivies', { n: toutes.length })}`}
          </div>
          <h2 className="t">{t('tn_titre')}</h2>
          <p className="lede">{t('tn_lede')}</p>
        </div>
        {derniere && (
          <Link
            href={derniere.chemin ?? `/analyses/${derniere.id}`}
            className="btn ghost sm"
          >
            ‹ {t('tn_revenir', { nom: derniere.nom })}
          </Link>
        )}
      </div>

      <div id="topPick" className="top3">
        {top.map((x) => {
          const rang = rangs.get(x.slug) ?? 0;
          return (
            <button
              key={x.slug}
              type="button"
              className={`tc3${rang === 1 ? ' first' : ''}${x.slug === focus?.slug ? ' hl' : ''}`}
              disabled={lancement !== null}
              onClick={() => void ouvrir(x)}
              onMouseEnter={() => setSurvol(x.slug)}
              onFocus={() => setSurvol(x.slug)}
            >
              <span className="tct">
                <span className={`rk${rang === 1 ? '' : ' s'}`}>{rang}</span>
                <span className="nm">
                  <i
                    className="dot"
                    style={{ background: `rgb(${couleur(x)})` }}
                  />
                  {x.nom}
                </span>
              </span>
              <span className="tags">{etiquettes(x)}</span>
              <span className="route">{texteTrajet(x) ?? aVenir}</span>
              <span className="kf">
                <span>
                  {mq(x) ? <Triv v={recherches(mq(x)!)} /> : <b>{aVenir}</b>}
                  {t('tn_recherches')}
                </span>
                <span>
                  <b>{mq(x)?.m1.alertes ?? aVenir}</b>
                  {t('tn_pics')}
                </span>
                <span>
                  <b>{mq(x) ? prixDe(mq(x)) : aVenir}</b>
                  {t('tn_prix_matiere')}
                </span>
              </span>
              <span className="go-a">
                {lancement === x.slug
                  ? td('Lancement…')
                  : `${t('tn_analyser')} ›`}
              </span>
            </button>
          );
        })}
      </div>

      <div className="tgrid">
        <div className="card tcard">
          <div className="tc-h">
            <h3>{t('tn_cote_a_cote')}</h3>
            <form
              className="search"
              id="searchForm"
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                const trouvee = visibles.find((x) => x.disponible);
                if (q && trouvee) void ouvrir(trouvee);
              }}
            >
              <label htmlFor="q" className="sr">
                {t('tn_rechercher')}
              </label>
              <input
                id="q"
                value={recherche}
                onChange={(e) => {
                  setRecherche(e.target.value);
                  setIndice('');
                }}
                placeholder={`${t('tn_rechercher')}…`}
                autoComplete="off"
              />
            </form>
          </div>
          <BarreFiltresSillages
            toutes={toutes}
            filtres={filtres}
            onChange={setFiltres}
            cles={['famille', 'statut', 'depart', 'pays']}
          />
          <div className="hint" aria-live="polite">
            {indice}
          </div>
          <div className="tablewrap">
            <table className="ttab" id="suggList">
              <thead>
                <tr>
                  {entete('rang', t('tn_rang'))}
                  {entete('nom', t('tendance'))}
                  {entete('priorite', t('tn_priorite'), true)}
                  {entete('recherches', t('tn_recherches_col'), true)}
                  {entete('pays', t('tn_pays'), true)}
                  {entete('pics', t('tn_pics_col'), true)}
                  {entete('prevision', t('tn_prevision_col'), true)}
                  {entete('prix', t('tn_prix_matiere_col'), true)}
                  {entete(null, t('tn_sources'))}
                </tr>
              </thead>
              <tbody>
                {reste.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="empty">
                      {visibles.length === 0
                        ? t('aucune_tendance_ne_correspond')
                        : t('tn_rien_de_plus')}{' '}
                      {visibles.length === 0 && (
                        <button
                          type="button"
                          className="freset"
                          onClick={() => {
                            setFiltres(SANS_FILTRE);
                            setRecherche('');
                          }}
                        >
                          {t('reinitialiser_les_filtres')}
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  reste.map((x) => {
                    const p = priorite(x);
                    return (
                      <tr
                        key={x.slug}
                        tabIndex={0}
                        className={x.slug === focus?.slug ? 'hl' : undefined}
                        onClick={() => void ouvrir(x)}
                        onKeyDown={(e) => e.key === 'Enter' && void ouvrir(x)}
                        onMouseEnter={() => setSurvol(x.slug)}
                        onFocus={() => setSurvol(x.slug)}
                      >
                        <td className="num">{rangs.get(x.slug)}</td>
                        <td className="n">
                          <span className="tn">
                            <i
                              className="dot"
                              style={{ background: `rgb(${couleur(x)})` }}
                            />
                            {x.nom}
                          </span>
                          <span className="tg2">
                            {etiquettes(x)}
                            {!x.disponible && (
                              <span className="chip off">{aVenir}</span>
                            )}
                          </span>
                        </td>
                        <td className="r">
                          {p === null ? (
                            venir
                          ) : (
                            <span className="pb">
                              <i
                                style={{
                                  width: `${Math.round((p / max) * 44)}px`,
                                }}
                              />
                              <b>{p}</b>
                            </span>
                          )}
                        </td>
                        <td className="r">
                          {mq(x) ? <Tri v={recherches(mq(x)!)} /> : venir}
                        </td>
                        <td className="r">{x.nbPays ?? venir}</td>
                        <td className="r">{mq(x)?.m1.alertes ?? venir}</td>
                        <td className="r">
                          {mq(x) ? <Tri v={prevision(mq(x)!)} /> : venir}
                        </td>
                        <td className="r">{mq(x) ? prixDe(mq(x)) : venir}</td>
                        <td>{sourcesDe(mq(x))}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <p className="rankwhy">{t('tn_classement')}</p>
          <p className="mention-donnees">{t('mq_mention')}</p>
        </div>

        <div className="gside">
          <GlobeSillages
            toutes={toutes}
            visibles={focus ? [focus] : visibles}
            cible={regionVisee(filtres)}
            onAnalyser={(x) => void ouvrir(x)}
          >
            {focus && (
              <div className="gcap" id="gCap">
                <b>
                  <i
                    className="dot"
                    style={{ background: `rgb(${couleur(focus)})` }}
                  />
                  {focus.nom}
                </b>
                <span>
                  {focus.origine
                    ? focus.dureeMois !== null
                      ? t('tn_part_de_pays', {
                          pays: td(focus.origine.nomPays),
                          n: focus.nbPays ?? 0,
                          mois: focus.dureeMois,
                        })
                      : t('tn_part_de', {
                          pays: td(focus.origine.nomPays),
                          n: focus.nbPays ?? 0,
                        })
                    : aVenir}
                  {focus.prochains[0] ? (
                    ` · ${t('tn_prochain_prevu', { pays: td(focus.prochains[0].nomPays) })}`
                  ) : focus.origine ? (
                    <span
                      title={
                        (mq(focus) &&
                          raison(mq(focus)!, 'diffusion.prochainMarche')) ||
                        undefined
                      }
                    >
                      {` · ${t('tn_aucun_prochain')}`}
                    </span>
                  ) : null}
                </span>
                {mq(focus) ? (
                  <span className="gvol">
                    {(() => {
                      const [r1, r3, r6] = recherches(mq(focus)!);
                      const [p1, p3, p6] = prevision(mq(focus)!);
                      const f = (v: number | null) => pct(v, locale);
                      return t('tn_gvol', {
                        r1: f(r1),
                        r3: f(r3),
                        r6: f(r6),
                        p1: f(p1),
                        p3: f(p3),
                        p6: f(p6),
                      });
                    })()}
                  </span>
                ) : (
                  focus.pourquoi && (
                    <span className="gvol">
                      {sansCodeModele(focus.pourquoi)}
                    </span>
                  )
                )}
              </div>
            )}
          </GlobeSillages>
        </div>
      </div>
      <ToastBienvenue />
    </section>
  );
}
