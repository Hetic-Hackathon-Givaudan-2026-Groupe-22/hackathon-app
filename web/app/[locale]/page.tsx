import { titreOnglet } from '@/lib/titre';
import { useTranslations } from 'next-intl';
import { ChoixLangue } from './choix-langue';
import { ChoixTheme } from './choix-theme';
import { IntroGo } from './intro-go';
import { Comete } from './logo';
import { PoudreOuverture } from './poudre-ouverture';

export const generateMetadata = titreOnglet('onglet_accueil');

// Ouverture du design Sillage : plein écran, poudre animée, accès au compte
export default function Accueil() {
  const t = useTranslations();
  return (
    <section id="v-intro" aria-label={t('ouverture')}>
      <PoudreOuverture />
      {/* Langue et mode d'affichage, avant même de se connecter (US-80) */}
      <div className="intro-reglages">
        <ChoixTheme />
        <ChoixLangue />
      </div>
      <div className="intro-in">
        <div className="brand" aria-label="Sillage">
          <Comete taille={64} anime />
          <span>sillage</span>
        </div>
        <h1>{t('avant_qu_une_tendance_arrive_elle_laisse_un_sill')}</h1>
        <p>{t('sillage_repere_les_tendances_suit_leur_trace_jus')}</p>
        <IntroGo />
      </div>
    </section>
  );
}
