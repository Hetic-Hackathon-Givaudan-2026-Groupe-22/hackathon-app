import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { CLIENT_SILLAGE } from '../analyses/analyse-sillage.js';
import {
  RefusSillage,
  type ClientSillage,
} from '../analyses/client-sillage.js';
import type { Courbe, Prevision, Sante } from '../analyses/contrat-sillage.js';
import { DRIZZLE, type Database } from '../database/database.module.js';
import { copiesDonnees } from '../db/schema.js';
import type { ListeMaquette } from './contrat-maquette.js';

// Après une panne, le service n'est pas rappelé avant ce délai : une page ne
// doit pas attendre à chaque affichage un service absent
const PAUSE_APRES_PANNE_MS = 30_000;

// Clé de la copie en base, aussi écrite par le seed (ia/maquette)
export const CLE_MAQUETTE = 'maquette';

export type Provenance = 'service' | 'copie';

export function cleCourbe(
  slug: string,
  p: { periodeMois: number; dateFigee?: string; comparer: boolean },
): string {
  return `courbe:${slug}:${p.periodeMois}:${p.dateFigee ?? ''}:${p.comparer}`;
}

// Lectures du service Data (courbes, prévision, santé), avec copie en base (ADR 0017)
@Injectable()
export class DonneesSillageService {
  private readonly log = new Logger(DonneesSillageService.name);
  private pauseJusqua = 0;

  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(CLIENT_SILLAGE) private readonly client: ClientSillage | null,
  ) {}

  courbe(
    slug: string,
    p: { periodeMois: 6 | 12 | 24; dateFigee?: string; comparer: boolean },
  ) {
    return this.lire<Courbe>(cleCourbe(slug, p), (c) => c.courbe(slug, p));
  }

  prevision(slug: string) {
    return this.lire<Prevision>(`prevision:${slug}`, (c) => c.prevision(slug));
  }

  // Les chiffres des écrans pour les tendances calculées (contrat maquette v0.4.0)
  maquette() {
    return this.lire<ListeMaquette>(CLE_MAQUETTE, (c) => c.maquette());
  }

  sante() {
    return this.lire<Sante>('sante', (c) => c.sante());
  }

  // Le service s'il répond (sa réponse est gardée), sinon la dernière copie,
  // sinon 503. Une tendance inconnue du service : 404 avec son message.
  private async lire<T extends object>(
    cle: string,
    appel: (c: ClientSillage) => Promise<T>,
  ): Promise<T & { provenance: Provenance }> {
    if (this.client && Date.now() >= this.pauseJusqua) {
      try {
        const valeur = await appel(this.client);
        await this.garder(cle, valeur);
        return { ...valeur, provenance: 'service' };
      } catch (e) {
        if (e instanceof RefusSillage) throw new NotFoundException(e.message);
        this.pauseJusqua = Date.now() + PAUSE_APRES_PANNE_MS;
        this.log.warn(`${cle} : ${(e as Error).message} ; copie en base`);
      }
    }
    const [copie] = await this.db
      .select()
      .from(copiesDonnees)
      .where(eq(copiesDonnees.cle, cle));
    if (!copie)
      throw new ServiceUnavailableException(
        'Données du service Data indisponibles',
      );
    return { ...(copie.valeur as T), provenance: 'copie' };
  }

  private async garder(cle: string, valeur: object): Promise<void> {
    await this.db
      .insert(copiesDonnees)
      .values({ cle, valeur })
      .onConflictDoUpdate({
        target: copiesDonnees.cle,
        set: { valeur, recueLe: new Date() },
      })
      .catch((e: unknown) =>
        this.log.warn(`Copie ${cle} : ${(e as Error).message}`),
      );
  }
}
