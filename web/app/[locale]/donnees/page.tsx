import { titreOnglet } from '@/lib/titre';
import { VueDonnees } from './vue-donnees';

export const generateMetadata = titreOnglet('onglet_donnees');

// Étape 6 · Données, comme dans le design
export default function PageDonnees() {
  return (
    <section className="view" id="v-donnees">
      <VueDonnees />
    </section>
  );
}
