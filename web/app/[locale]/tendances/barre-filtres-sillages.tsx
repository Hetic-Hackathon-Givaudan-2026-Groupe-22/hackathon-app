'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useTd } from '@/lib/traduction';
import type { TendanceResume } from '@/lib/api';
import { couleurFamille, libelleFamille, statutTendance } from '@/lib/famille';
import {
  compter,
  filtrer,
  nombreFiltresActifs,
  REGIONS,
  SANS_FILTRE,
  valeursDe,
  type CleFiltre,
  type Filtres,
} from '@/lib/filtres';

type Option = { valeur: string; libelle: string };

// Les filtres, chacun en pastille qui ouvre sa liste (US-11, US-41, US-59) ;
// cles choisit lesquels montrer, dans quel ordre
export function BarreFiltresSillages({
  toutes,
  filtres,
  onChange,
  cles,
}: {
  toutes: TendanceResume[];
  filtres: Filtres;
  onChange: (f: Filtres) => void;
  cles?: CleFiltre[];
}) {
  const t = useTranslations();
  const td = useTd();
  const [ouvert, setOuvert] = useState<{
    cle: CleFiltre;
    gauche: number;
    haut: number;
  } | null>(null);

  // La liste se ferme au défilement, à Échap ou en cliquant ailleurs
  useEffect(() => {
    if (!ouvert) return;
    const fermer = () => setOuvert(null);
    const touche = (e: KeyboardEvent) => e.key === 'Escape' && fermer();
    const clic = (e: MouseEvent) => {
      const cible = e.target as Element;
      if (!cible.closest('#fpop') && !cible.closest('.fbtn')) fermer();
    };
    addEventListener('scroll', fermer, { passive: true });
    addEventListener('keydown', touche);
    addEventListener('click', clic);
    return () => {
      removeEventListener('scroll', fermer);
      removeEventListener('keydown', touche);
      removeEventListener('click', clic);
    };
  }, [ouvert]);

  // Nom d'un pays d'après son code, tel que la Data l'écrit
  const nomPays = (code: string) =>
    td(
      toutes
        .flatMap((x) => [x.origine, ...x.destinations, ...x.prochains])
        .find((l) => l?.pays === code)?.nomPays ?? code,
    );
  const definitions: { cle: CleFiltre; libelle: string; options: Option[] }[] =
    [
      {
        cle: 'intensite',
        libelle: t('fl_intensite'),
        options: [
          { valeur: '', libelle: td('Toutes') },
          { valeur: 'fort', libelle: t('fl_fort') },
          { valeur: 'moyen', libelle: t('fl_moyen') },
          { valeur: 'faible', libelle: t('fl_faible') },
        ],
      },
      {
        cle: 'origine',
        libelle: t('fl_localisation'),
        options: [
          { valeur: '', libelle: td('Tous les pays') },
          ...valeursDe(toutes, 'origine')
            .map((code) => ({ valeur: code, libelle: nomPays(code) }))
            .sort((a, b) => a.libelle.localeCompare(b.libelle)),
        ],
      },
      {
        cle: 'depart',
        libelle: td('Départ'),
        options: [
          { valeur: '', libelle: td('Toutes les régions') },
          ...REGIONS.map((r) => ({ valeur: r, libelle: td(r) })),
        ],
      },
      {
        cle: 'arrivee',
        libelle: td('Arrivée'),
        options: [
          { valeur: '', libelle: td('Partout') },
          ...REGIONS.map((r) => ({ valeur: r, libelle: td(r) })),
        ],
      },
      {
        cle: 'famille',
        libelle: td('Famille'),
        options: [
          { valeur: '', libelle: td('Toutes') },
          ...valeursDe(toutes, 'famille').map((f) => ({
            valeur: f,
            libelle: td(libelleFamille(f)),
          })),
        ],
      },
      {
        cle: 'statut',
        libelle: td('Statut'),
        options: [
          { valeur: '', libelle: td('Tous') },
          ...valeursDe(toutes, 'statut').map((s) => ({
            valeur: s,
            libelle: td(statutTendance(s).libelle),
          })),
        ],
      },
      {
        cle: 'pays',
        libelle: td('Pays'),
        options: [
          { valeur: '', libelle: td('Tous les pays') },
          ...valeursDe(toutes, 'pays')
            .map((code) => ({
              valeur: code,
              libelle: td(
                toutes
                  .flatMap((x) => [
                    x.origine,
                    ...x.destinations,
                    ...x.prochains,
                  ])
                  .find((l) => l?.pays === code)?.nomPays ?? code,
              ),
            }))
            .sort((a, b) => a.libelle.localeCompare(b.libelle)),
        ],
      },
      {
        cle: 'debut',
        libelle: td('Date de début'),
        options: [
          { valeur: '', libelle: td('Toutes') },
          ...valeursDe(toutes, 'debut').map((a) => ({ valeur: a, libelle: a })),
        ],
      },
      {
        cle: 'duree',
        libelle: td('Durée'),
        options: [
          { valeur: '', libelle: td('Toutes') },
          { valeur: 'courte', libelle: td('Moins de 6 mois') },
          { valeur: 'longue', libelle: td('6 mois et plus') },
        ],
      },
      {
        cle: 'note',
        libelle: td('Note'),
        options: [
          { valeur: '', libelle: td('Toutes les notes') },
          ...valeursDe(toutes, 'note').map((n) => ({ valeur: n, libelle: n })),
        ],
      },
      {
        cle: 'matiere',
        libelle: td('Matière'),
        options: [
          { valeur: '', libelle: td('Toutes les matières') },
          ...valeursDe(toutes, 'matiere').map((m) => ({
            valeur: m,
            libelle: m,
          })),
        ],
      },
    ];

  const montres = cles
    ? cles.flatMap((c) => definitions.filter((d) => d.cle === c))
    : definitions.filter((d) => d.cle !== 'pays' && d.cle !== 'debut');
  const n = filtrer(toutes, filtres).length;
  const actifs = nombreFiltresActifs(filtres);
  const def = ouvert && definitions.find((d) => d.cle === ouvert.cle);

  return (
    <>
      <div
        className="filters"
        role="toolbar"
        aria-label={t('filtrer_les_tendances')}
      >
        {montres.map((d) => {
          const actif = filtres[d.cle] !== '';
          const choisi = d.options.find((o) => o.valeur === filtres[d.cle]);
          return (
            <button
              key={d.cle}
              type="button"
              className={`fbtn${actif ? ' on' : ''}`}
              aria-haspopup="true"
              aria-expanded={ouvert?.cle === d.cle}
              onClick={(e) => {
                if (ouvert?.cle === d.cle) return setOuvert(null);
                const r = e.currentTarget.getBoundingClientRect();
                setOuvert({
                  cle: d.cle,
                  gauche: Math.min(innerWidth - 270, r.left),
                  haut: r.bottom + 6,
                });
              }}
            >
              {d.cle === 'famille' && actif && (
                <i
                  className="dot"
                  style={{
                    background: `rgb(${couleurFamille(filtres.famille)})`,
                  }}
                />
              )}
              <span className="fl">{d.libelle}</span>
              <b>{actif ? choisi?.libelle : td('Tous')}</b>
              <span className="car" aria-hidden="true">
                ▾
              </span>
            </button>
          );
        })}
        <span className="fcount">
          <b>{n}</b> {t('tendances_affichees', { n })}
        </span>
        {actifs > 0 && (
          <button
            type="button"
            className="freset"
            onClick={() => onChange(SANS_FILTRE)}
          >
            {td('Réinitialiser')}
          </button>
        )}
      </div>

      {def && ouvert && (
        <div
          className="fpop"
          id="fpop"
          style={{ left: ouvert.gauche, top: ouvert.haut }}
        >
          <div className="eyebrow" style={{ padding: '4px 8px 6px' }}>
            {def.libelle}
          </div>
          <div className="fopts">
            {def.options.length === 1 && (
              <p className="note" style={{ margin: '4px 8px' }}>
                {td('À venir')}
              </p>
            )}
            {def.options.map((o) => (
              <button
                key={o.valeur || 'tous'}
                type="button"
                aria-pressed={filtres[def.cle] === o.valeur}
                onClick={() => {
                  onChange({ ...filtres, [def.cle]: o.valeur } as Filtres);
                  setOuvert(null);
                }}
              >
                {def.cle === 'famille' && o.valeur && (
                  <i
                    className="dot"
                    style={{ background: `rgb(${couleurFamille(o.valeur)})` }}
                  />
                )}
                <span>{o.libelle}</span>
                {o.valeur && (
                  <em>{compter(toutes, filtres, def.cle, o.valeur)}</em>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
