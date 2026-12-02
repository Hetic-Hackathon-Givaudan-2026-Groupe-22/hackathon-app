import { titreOnglet } from '@/lib/titre';
import { PageVue } from './page-vue';

export const generateMetadata = titreOnglet('onglet_analyse');

// Étape 2 · Agents : le suivi de l'analyse, puis le tour de table
export default function PageAgents({
  params,
}: PageProps<'/[locale]/analyses/[id]'>) {
  return <PageVue params={params} vue="tour" />;
}
