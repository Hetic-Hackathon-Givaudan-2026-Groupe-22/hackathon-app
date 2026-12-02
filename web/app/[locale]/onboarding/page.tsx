'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { useState } from 'react';
import { apiPatch } from '@/lib/api';
import { DIVISIONS, REGIONS } from '@/lib/profil';
import { useSession, type Utilisateur } from '@/lib/session';
import { useTd } from '@/lib/traduction';
import { Comete } from '../logo';

// Onboarding de la maquette finale, juste après la création du compte :
// nom, poste, division et région, puis les tendances (US-05, US-51)
export default function Onboarding() {
  const t = useTranslations();
  const td = useTd();
  const router = useRouter();
  const { utilisateur, setUtilisateur } = useSession();
  const [nom, setNom] = useState(utilisateur?.nom ?? '');
  const [poste, setPoste] = useState(
    utilisateur?.metier ?? 'Consumer Insights',
  );
  const [division, setDivision] = useState(
    utilisateur?.division ?? DIVISIONS[0],
  );
  const [region, setRegion] = useState(utilisateur?.region ?? REGIONS[0]);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function valider() {
    const n = nom.trim();
    if (!n) {
      document.getElementById('pName')?.focus();
      return;
    }
    setEnvoi(true);
    setErreur(null);
    try {
      setUtilisateur(
        await apiPatch<Utilisateur>('/moi', {
          nom: n,
          metier: poste.trim() || 'Consumer Insights',
          division,
          region,
        }),
      );
      // Le toast « Bienvenue » de la maquette s'affiche sur les tendances
      sessionStorage.setItem('sillage-bienvenue', n.split(' ')[0]);
      router.push('/tendances');
    } catch (e) {
      setErreur((e as Error).message);
      setEnvoi(false);
    }
  }

  return (
    <section id="v-onboarding" className="view">
      <div className="narrow" style={{ maxWidth: 880 }}>
        <div className="logo" style={{ marginBottom: 18 }}>
          <Comete />
          Sillage
        </div>
        <div id="ob1">
          <div className="eyebrow">{t('bienvenue_sur_sillage')}</div>
          <h2 className="t">{t('parlez_nous_de_vous')}</h2>
          <p className="lede">{t('ob_lede')}</p>
          <div className="obgrid">
            <div className="fld">
              <label htmlFor="pName">{t('ob_nom')}</label>
              <input
                id="pName"
                value={nom}
                autoComplete="name"
                onChange={(e) => setNom(e.target.value)}
              />
            </div>
            <div className="fld">
              <label htmlFor="pRole">{t('ob_poste')}</label>
              <input
                id="pRole"
                value={poste}
                onChange={(e) => setPoste(e.target.value)}
              />
            </div>
            <div className="fld">
              <label htmlFor="pDiv">{t('ob_division')}</label>
              <select
                id="pDiv"
                value={division}
                onChange={(e) => setDivision(e.target.value)}
              >
                {DIVISIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="fld">
              <label htmlFor="pReg">{t('ob_region')}</label>
              <select
                id="pReg"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
              >
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {td(r)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="note" style={{ margin: '18px 0 0' }}>
            {t('ob_note')}
          </p>
          {erreur && (
            <p className="hint" role="alert">
              {erreur}
            </p>
          )}
          <div className="foot">
            <button
              className="btn"
              id="obNext"
              type="button"
              disabled={envoi}
              onClick={valider}
            >
              {t('ob_voir_tendances')}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
