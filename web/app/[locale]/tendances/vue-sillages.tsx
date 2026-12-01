'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useTd } from '@/lib/traduction';
import { apiGet, apiPost, type TendanceResume } from '@/lib/api';
import { texteTrajet } from '@/lib/catalogue';
import { couleurFamille, statutTendance } from '@/lib/famille';
import { filtrer, regionVisee, SANS_FILTRE } from '@/lib/filtres';
import { formatDate } from '@/lib/format';
import { BarreFiltresSillages } from './barre-filtres-sillages';
import { GlobeSillages } from './globe-sillages';

// Vue Sillages du design : filtres, globe et suggestions, sur le catalogue du
// service Data (ADR 0017) ; les tendances suivies passent en tête (US-09)
export function VueSillages() {
  const t = useTranslations();
  const td = useTd();
  const locale = useLocale();
  const router = useRouter();
  const [toutes, setToutes] = useState<TendanceResume[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [filtres, setFiltres] = useState(SANS_FILTRE);
  const [choisie, setChoisie] = useState<string | null>(null);
  const [recherche, setRecherche] = useState('');
  const [indice, setIndice] = useState('');
  const [lancement, setLancement] = useState<string | null>(null);

  useEffect(() => {
    apiGet<TendanceResume[]>('/tendances')
      .then(setToutes)
      .catch((e: Error) => setErreur(e.message));
  }, []);

  // US-14 : lancer l'analyse démarre les agents, puis ouvre leur salle
  async function lancer(slug: string) {
    setLancement(slug);
    try {
      const { id } = await apiPost<{ id: number }>('/analyses', {
        tendance: slug,
      });
      router.push(`/analyses/${id}`);
    } catch (e) {
      setIndice((e as Error).message);
      setLancement(null);
    }
  }

  if (erreur) return <div className="empty">{erreur}</div>;
  if (!toutes) return <p className="note">{t('chargement')}</p>;

  const q = recherche.trim().toLowerCase();
  const visibles = filtrer(toutes, filtres).filter(
    (x) => !q || x.nom.toLowerCase().includes(q),
  );
  // La tendance mise en avant : celle choisie, sinon une suivie, sinon la plus
  // probablement durable ; jamais une tendance éteinte ou pas encore analysable
  const candidates = visibles.filter(
    (x) => x.disponible && x.statut !== 'eteint',
  );
  const chaude =
    visibles.find((x) => x.slug === choisie && x.disponible) ??
    candidates.find((x) => x.suivie) ??
    [...candidates].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0];
  const miseAJour = toutes
    .map((x) => x.miseAJour)
    .filter((d): d is string => d !== null)
    .sort()
    .at(-1);

  return (
    <>
      <div className="head">
        <div>
          <div className="eyebrow">
            {td('Veille en continu')}
            {miseAJour &&
              ` · ${t('donnees_au')} ${formatDate(miseAJour, locale)}`}
          </div>
          <h2 className="t">{t('les_sillages_du_moment')}</h2>
          <p className="lede">{t('chaque_tendance_laisse_une_trainee')}</p>
          <BarreFiltresSillages
            toutes={toutes}
            filtres={filtres}
            onChange={setFiltres}
          />
        </div>
      </div>

      <div className="g1">
        <GlobeSillages
          toutes={toutes}
          visibles={visibles}
          cible={regionVisee(filtres)}
        />
        <div className="sugg">
          <div className="eyebrow">{t('sillage_vous_suggere')}</div>
          <div className="sugglist">
            {visibles.length === 0 && (
              <div className="empty">
                {t('aucune_tendance_ne_correspond')}
                <br />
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
              </div>
            )}
            {visibles.map((x) => {
              const statut = statutTendance(x.statut);
              const estChaude = x.slug === chaude?.slug;
              return (
                <div
                  key={x.slug}
                  role="button"
                  tabIndex={0}
                  className={`sg${estChaude ? ' hot' : ''}`}
                  onClick={() => setChoisie(x.slug)}
                  onKeyDown={(e) =>
                    (e.key === 'Enter' || e.key === ' ') && setChoisie(x.slug)
                  }
                >
                  <div className="h">
                    <b>
                      <i
                        className="dot"
                        style={{
                          background: `rgb(${couleurFamille(x.statut === 'eteint' ? null : x.famille)})`,
                        }}
                      />
                      {x.nom}
                    </b>
                    <span className={`chip ${statut.chip}`}>
                      {td(statut.libelle)}
                    </span>
                  </div>
                  <div className="why">
                    <b>{t('pourquoi_2')}</b>
                    <span>{x.pourquoi ?? td('À venir')}</span>
                  </div>
                  <div className="f">
                    <span className="note">
                      {texteTrajet(x) ?? td('À venir')}
                    </span>
                    {estChaude ? (
                      <button
                        type="button"
                        className="btn sm"
                        disabled={lancement !== null}
                        onClick={(e) => {
                          e.stopPropagation();
                          void lancer(x.slug);
                        }}
                      >
                        {td(
                          lancement === x.slug
                            ? 'Lancement…'
                            : 'Lancer l’analyse',
                        )}
                      </button>
                    ) : x.demo ? (
                      <span className="ph">{td('démo')}</span>
                    ) : x.suivie ? (
                      <span className="ph">{t('suivie')}</span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
          <form
            className="search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              const trouvee = toutes.find(
                (x) => q && x.disponible && x.nom.toLowerCase().includes(q),
              );
              if (trouvee) void lancer(trouvee.slug);
              else
                setIndice(
                  q
                    ? t('tendance_non_analysable', { q: recherche.trim() })
                    : t('saisissez_une_tendance'),
                );
            }}
          >
            <label htmlFor="q" style={{ position: 'absolute', left: -9999 }}>
              {t('analyser_une_autre_tendance')}
            </label>
            <input
              id="q"
              value={recherche}
              onChange={(e) => {
                setRecherche(e.target.value);
                setIndice('');
              }}
              placeholder={t('ou_analysez_une_tendance_reperee')}
              autoComplete="off"
            />
            <button className="btn ghost" type="submit">
              {td('Analyser')}
            </button>
          </form>
          <div className="hint" aria-live="polite">
            {indice}
          </div>
        </div>
      </div>
    </>
  );
}
