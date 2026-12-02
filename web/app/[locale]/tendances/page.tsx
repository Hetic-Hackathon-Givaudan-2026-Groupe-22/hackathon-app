import { VueSillages } from './vue-sillages';

export const metadata = { title: 'Sillages · Sillage' };

// Étape 1 · Sillages, comme dans le design
export default function PageSillages() {
  return (
    <section className="view" id="v-sillages">
      <VueSillages />
    </section>
  );
}
