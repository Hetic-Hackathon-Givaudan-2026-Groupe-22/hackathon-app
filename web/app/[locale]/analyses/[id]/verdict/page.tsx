import { PageVue } from '../page-vue';

export const metadata = { title: 'Verdict · Sillage' };

// Étape 4 · Verdict : la décision proposée, à valider ou modifier (US-32)
export default function PageVerdict({
  params,
}: PageProps<'/[locale]/analyses/[id]/verdict'>) {
  return <PageVue params={params} vue="verdict" />;
}
