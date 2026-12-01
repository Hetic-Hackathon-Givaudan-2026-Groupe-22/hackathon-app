import { PageVue } from '../page-vue';

export const metadata = { title: 'Constellation · Sillage' };

// Étape 3 · Constellation : de la tendance aux notes, aux matières et aux prix
export default function PageConstellation({
  params,
}: PageProps<'/[locale]/analyses/[id]/constellation'>) {
  return <PageVue params={params} vue="chaine" />;
}
