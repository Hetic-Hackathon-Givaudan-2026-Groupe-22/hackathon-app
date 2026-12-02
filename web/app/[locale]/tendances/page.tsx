import { titreOnglet } from '@/lib/titre';
import { VueSillages } from './vue-sillages';

export const generateMetadata = titreOnglet('onglet_tendances');

// Étape 1 · Tendances, comme dans la maquette finale
export default function PageSillages() {
  return <VueSillages />;
}
