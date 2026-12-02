import { titreOnglet } from '@/lib/titre';
import { PageVue } from '../page-vue';

export const generateMetadata = titreOnglet('onglet_constellation');

// Étape 3 · Constellation : de la tendance aux notes, aux matières et aux prix
export default function PageConstellation({
  params,
}: PageProps<'/[locale]/analyses/[id]/constellation'>) {
  return <PageVue params={params} vue="chaine" />;
}
