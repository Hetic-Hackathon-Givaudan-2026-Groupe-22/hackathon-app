import { VueDonnees } from './vue-donnees';

export const metadata = { title: 'Données · Sillage' };

// Étape 6 · Données, comme dans le design
export default function PageDonnees() {
  return (
    <section className="view" id="v-donnees">
      <VueDonnees />
    </section>
  );
}
