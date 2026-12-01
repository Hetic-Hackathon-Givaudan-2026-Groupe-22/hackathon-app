'use client';

import { useState } from 'react';
import type { Analyse, Message } from '@/lib/analyse';
import { ChaineMatieres } from './chaine-matieres';
import { DecisionVerdict } from './decision-verdict';
import { DetailMessage } from './detail-message';
import { EnteteDecision } from './entete-decision';
import { RaisonsVerdict } from './raisons-verdict';
import { SourcesVerdict } from './sources-verdict';
import { TourDeTable } from './tour-de-table';
import { VerdictAnalyse } from './verdict-analyse';

export type VueAnalyse = 'tour' | 'chaine' | 'verdict';

// Résultat d'une analyse terminée, une vue par étape du parcours :
// Agents (tour de table, US-15), Constellation (notes et prix), Verdict
export function ResultatAnalyse({
  analyse,
  onMaj,
  vue = 'tour',
}: {
  analyse: Analyse;
  onMaj: (a: Analyse) => void;
  vue?: VueAnalyse;
}) {
  const [ouvert, setOuvert] = useState<Message | null>(null);
  const messages = analyse.messages ?? [];

  return (
    <section style={{ marginTop: 22 }}>
      {vue === 'tour' && (
        <TourDeTable messages={messages} onOuvrir={setOuvert} />
      )}

      {vue === 'chaine' && <ChaineMatieres analyse={analyse} />}

      {vue === 'verdict' && (
        <div className="narrow" style={{ marginTop: 18 }}>
          <EnteteDecision analyse={analyse} />
          <VerdictAnalyse
            analyse={analyse}
            raisons={<RaisonsVerdict analyse={analyse} onOuvrir={setOuvert} />}
          />
          <SourcesVerdict analyse={analyse} />
          <DecisionVerdict analyse={analyse} onMaj={onMaj} />
        </div>
      )}

      <DetailMessage
        messages={messages}
        message={ouvert}
        onFermer={() => setOuvert(null)}
      />
    </section>
  );
}
