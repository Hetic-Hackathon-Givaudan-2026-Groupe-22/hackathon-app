'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';

// Panneaux repliables de la maquette finale (layoutSplit et togglePane) : un
// seul panneau replié à la fois, réduit à un rail de 52 px qu'un clic rouvre
export type Volet = { titre: string; nom: string; contenu: ReactNode };

function Icone({ cote }: { cote: 'gauche' | 'droite' }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d={cote === 'gauche' ? 'M9 4v16' : 'M15 4v16'} />
    </svg>
  );
}

export function DeuxVolets({
  colonnes,
  gauche,
  droite,
  style,
}: {
  colonnes: [string, string];
  gauche: Volet;
  droite: Volet;
  style?: React.CSSProperties;
}) {
  const t = useTranslations();
  const [replie, setReplie] = useState<0 | 1 | null>(null);
  const basculer = (k: 0 | 1) => setReplie((r) => (r === k ? null : k));
  const cols = colonnes.map((c, k) =>
    replie === k ? '52px' : replie !== null ? 'minmax(0,1fr)' : c,
  );
  return (
    <div
      className={`split${replie !== null ? ' one' : ''}`}
      data-cols={colonnes.join('|')}
      style={{ ...style, gridTemplateColumns: cols.join(' ') }}
    >
      {[gauche, droite].map((v, k) => {
        const ferme = replie === k;
        return (
          <div
            key={v.nom}
            className={`pane${ferme ? ' collapsed' : ''}`}
            data-side={k === 0 ? 'left' : 'right'}
            data-name={v.nom}
            onClick={(e) => {
              if (ferme && !(e.target as Element).closest('.pane-t'))
                basculer(k as 0 | 1);
            }}
          >
            <div className="pane-h">
              <span className="pt eyebrow">{v.titre}</span>
              <button
                className="pane-t"
                type="button"
                aria-expanded={!ferme}
                title={t(ferme ? 'tr_afficher_panneau' : 'tr_masquer_panneau')}
                aria-label={`${t(ferme ? 'tr_afficher' : 'tr_masquer')} : ${v.nom}`}
                onClick={() => basculer(k as 0 | 1)}
              >
                <Icone cote={k === 0 ? 'gauche' : 'droite'} />
              </button>
            </div>
            <div className="pane-body">{v.contenu}</div>
          </div>
        );
      })}
    </div>
  );
}
