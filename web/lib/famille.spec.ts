import { describe, expect, it } from 'vitest';
import {
  couleurFamille,
  ETEINT,
  LEGENDE_FAMILLES,
  LEGENDE_STATUTS,
  libelleFamille,
  statutTendance,
} from './famille';

describe('couleurFamille', () => {
  it('donne la couleur pastel de chaque famille du contrat Data', () => {
    expect(couleurFamille('gourmand')).toBe('246,195,94');
    expect(couleurFamille('vert')).toBe('142,214,184');
    expect(couleurFamille('floral')).toBe('169,184,245');
  });

  it('gris « éteint » pour une famille inconnue ou pas encore reçue', () => {
    expect(couleurFamille('boise')).toBe(ETEINT);
    expect(couleurFamille(null)).toBe(ETEINT);
  });
});

describe('libelleFamille', () => {
  it('nom affiché de la famille, « À venir » sans famille', () => {
    expect(libelleFamille('fruite')).toBe('Fruité');
    expect(libelleFamille(null)).toBe('À venir');
  });
});

describe('statutTendance (US-09)', () => {
  it('libellé et couleur de la pastille, comme dans le design', () => {
    expect(statutTendance('a_trancher')).toEqual({
      libelle: 'À trancher',
      chip: 'risk',
    });
    expect(statutTendance('eteint').chip).toBe('off');
  });

  it('statut absent : « À venir » ; inconnu : affiché tel quel', () => {
    expect(statutTendance(null).libelle).toBe('À venir');
    expect(statutTendance('autre')).toEqual({ libelle: 'autre', chip: 'off' });
  });
});

describe('légende (US-12)', () => {
  it('chaque famille de la légende a sa propre couleur', () => {
    const couleurs = LEGENDE_FAMILLES.map(couleurFamille);
    expect(new Set(couleurs).size).toBe(LEGENDE_FAMILLES.length);
    expect(couleurs).not.toContain(ETEINT);
  });

  it('chaque statut a un texte et une couleur distincte', () => {
    expect(LEGENDE_STATUTS.map((s) => s.libelle)).toEqual([
      'À trancher',
      'Signal fort',
      'Signal faible',
      'Éteint',
    ]);
    expect(new Set(LEGENDE_STATUTS.map((s) => s.chip)).size).toBe(4);
  });
});
