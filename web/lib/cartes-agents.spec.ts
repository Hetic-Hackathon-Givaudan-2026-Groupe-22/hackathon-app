import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Analyse, Message } from './analyse';
import type { TendanceResume } from './api';
import { cartesAgents } from './cartes-agents';
import type { ListeMaquette } from './maquette';

const msg = (tour: number, agent: string, contenu: string): Message => ({
  tour,
  agent,
  repondA: null,
  relation: null,
  contenu,
  statut: 'etabli',
  position: 50,
  sources: [
    {
      titre: 't',
      editeur: 'Google Trends',
      date: '2026-11-01',
      url: null,
      verifiee: true,
    },
  ],
});

const analyse = {
  id: 1,
  mode: 'reel',
  perimetre: {
    tendance: { slug: 'pistache', nom: 'Pistache' },
    marche: null,
    periode: '',
  },
  demarreeLe: '2026-12-02T10:00:00Z',
  dureeMs: 0,
  ecouleMs: 0,
  statut: 'terminee',
  agents: [
    { nom: 'Veilleur', role: 'Repère', statut: 'termine' },
    { nom: 'Acheteur', role: 'Prix', statut: 'termine' },
    { nom: 'Stratège', role: 'Verdict', statut: 'termine' },
  ],
  messages: [
    msg(1, 'Veilleur', 'Recherché dans 5 pays. Depuis 2020.'),
    msg(2, 'Acheteur', 'Le prix monte.'),
    msg(3, 'Veilleur', 'Le signal tient. Encore.'),
  ],
  chaine: {
    notes: [],
    matieres: [],
    prix: [
      {
        nom: 'Pistache',
        detail: '',
        source: 'FRED',
        valeurFin: 240.4,
        unite: 'indice',
        variationPct: 12.1,
        periode: '2025-09 → 2026-09',
      },
    ],
  },
} as Analyse;

const resume = {
  nbPays: 5,
  dureeMois: 79,
  origine: { pays: 'JP', nomPays: 'Japon', ville: null },
  destinations: [],
  prochains: [],
} as unknown as TendanceResume;

describe('cartesAgents', () => {
  const cartes = cartesAgents(analyse, resume);

  it('suit l’ordre des agents de l’analyse', () => {
    expect(cartes.map((c) => c.nom)).toEqual([
      'Veilleur',
      'Acheteur',
      'Stratège',
    ]);
  });

  it('tire les chiffres de l’analyse et du catalogue', () => {
    expect(cartes[0].principal).toMatchObject({ valeur: '5', tour: 1 });
    expect(cartes[1].principal.valeur).toBe('+12,1 %');
    expect(cartes[1].principal.params?.matiere).toBe('Pistache');
  });

  it('laisse à venir ce qui manque, sans l’inventer', () => {
    expect(cartes[1].secondaires[1].valeur).toBeNull();
    expect(cartes[2].principal.valeur).toBeNull();
  });

  it('conclut par la première phrase du dernier message de l’agent', () => {
    expect(cartes[0].conclusion).toBe('Le signal tient.');
    expect(cartes[0].messages).toHaveLength(2);
  });
});

describe('cartesAgents sur les données réelles (contrat maquette v0.4.0)', () => {
  const pistache = (
    JSON.parse(
      readFileSync(
        join(
          import.meta.dirname,
          '../../ia/maquette/maquette_donnees_v0.4.0.json',
        ),
        'utf8',
      ),
    ) as ListeMaquette
  ).tendances.find((t) => t.slug === 'pistache')!;
  const cartes = cartesAgents(analyse, resume, 'fr', pistache);

  it('le Veilleur compte les pics détectés et les recherches sur 6 mois', () => {
    expect(cartes[0].principal).toMatchObject({
      valeur: '21',
      libelle: 'ag_pics',
    });
    expect(cartes[0].secondaires[0].valeur).toBe('−16,7 %');
  });

  it('le Stratège lit la prévision à 6 mois', () => {
    expect(cartes[2].secondaires[1]).toMatchObject({
      valeur: '+14 %',
      libelle: 'ag_prevision_6',
    });
  });
});
