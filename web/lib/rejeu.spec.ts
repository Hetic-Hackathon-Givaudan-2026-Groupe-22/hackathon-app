import { describe, expect, it } from 'vitest';
import { etatAu, libelleMois, mois, phasesAu, type Courbe } from './rejeu';

const serie = (code: string) => ({
  code,
  nomPays: code,
  points: [
    { date: '2025-01', indice: 10 },
    { date: '2025-02', indice: 20 },
  ],
});

const courbe: Courbe = {
  slug: 'pistache',
  periodeMois: 6,
  dateFigee: null,
  pays: [serie('FR'), serie('JP'), serie('US')],
  phases: [
    { pays: 'FR', debut: '2025-01', fin: '2025-02', phase: 'croissance' },
    { pays: 'JP', debut: '2025-01', fin: '2025-01', phase: 'emergence' },
    { pays: 'JP', debut: '2025-02', fin: '2025-02', phase: 'croissance' },
    { pays: 'US', debut: '2025-01', fin: '2025-02', phase: 'repli' },
  ],
  comparaison: null,
  avertissement: '',
};

describe('rejeu', () => {
  it('liste les mois couverts, triés', () => {
    expect(mois(courbe)).toEqual(['2025-01', '2025-02']);
  });

  it('donne la phase de chaque pays au mois choisi', () => {
    expect(phasesAu(courbe, '2025-01')).toEqual([
      'croissance',
      'emergence',
      'repli',
    ]);
  });

  it('retient la phase la plus partagée, sans additionner les indices', () => {
    expect(etatAu(courbe, '2025-02')).toEqual({
      libelle: 'Sillage qui s’étend',
      chip: 'go',
      pays: 2,
    });
    expect(etatAu(courbe, '2024-01')).toBeNull();
  });

  it('écrit le mois en clair', () => {
    expect(libelleMois('2024-11')).toBe('nov. 2024');
  });
});
