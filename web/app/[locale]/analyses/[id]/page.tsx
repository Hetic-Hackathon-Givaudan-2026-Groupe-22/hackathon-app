import { PageVue } from './page-vue';

export const metadata = { title: 'Agents · Sillage' };

// Étape 2 · Agents : le suivi de l'analyse, puis le tour de table
export default function PageAgents({
  params,
}: PageProps<'/[locale]/analyses/[id]'>) {
  return <PageVue params={params} vue="tour" />;
}
