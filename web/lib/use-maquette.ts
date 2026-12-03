'use client';

import { useEffect, useState } from 'react';
import { apiGet } from './api';
import type { ListeMaquette, TendanceMaquette } from './maquette';

// Les chiffres réels des écrans, lus une fois par page et partagés entre les
// composants ; une tendance sans bloc garde ses « — » (ADR 0017)
let enCours: Promise<Map<string, TendanceMaquette>> | null = null;

function charger(): Promise<Map<string, TendanceMaquette>> {
  enCours ??= apiGet<ListeMaquette>('/maquette/tendances')
    .then((l) => new Map(l.tendances.map((t) => [t.slug, t])))
    .catch(() => {
      enCours = null;
      return new Map<string, TendanceMaquette>();
    });
  return enCours;
}

export function useMaquette(): Map<string, TendanceMaquette> {
  const [carte, setCarte] = useState<Map<string, TendanceMaquette>>(
    () => new Map(),
  );
  useEffect(() => {
    let actif = true;
    void charger().then((c) => actif && setCarte(c));
    return () => {
      actif = false;
    };
  }, []);
  return carte;
}
