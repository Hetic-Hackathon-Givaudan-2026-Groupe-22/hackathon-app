import { titreOnglet } from '@/lib/titre';

export const generateMetadata = titreOnglet('onglet_historique');

export default function Disposition({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
