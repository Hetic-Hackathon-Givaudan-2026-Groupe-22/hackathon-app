'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '@/i18n/navigation';
import { useTd } from '@/lib/traduction';
import type { Analyse, Message } from '@/lib/analyse';
import { etapeSalle } from '@/lib/agents';
import type { TextesSalle } from '@/lib/salle-agents';
import { DetailMessage } from './detail-message';
import { SalleAgents } from './salle-agents';
import { TourDeTable } from './tour-de-table';

// Couleur de chaque agent dans la salle (teintes du design)
const TEINTES = [
  '169,184,245',
  '244,166,183',
  '120,170,220',
  '246,195,94',
  '120,126,142',
];

// Étape 2 · Agents, comme dans le design : la chaîne des agents, leur salle et
// leur fil ; l'avancement vient de l'API (ADR 0007)
export function VueAgents({ analyse }: { analyse: Analyse }) {
  const t = useTranslations();
  const td = useTd();
  const [ouvert, setOuvert] = useState<Message | null>(null);
  const [rejeu, setRejeu] = useState(0);
  const terminee = analyse.statut === 'terminee';
  const messages = analyse.messages ?? [];
  const etape = etapeSalle(analyse.agents, terminee);

  const taches = [
    t('tache_signaux'),
    t('tache_buzz_ou_durable'),
    t('tache_diffusion'),
    t('tache_matieres_et_prix'),
    t('tache_verdict'),
  ];
  const noms = analyse.agents.map((a) => a.nom);
  const roles = analyse.agents.map((a) => td(a.role));
  // Lus par la salle à son ouverture
  const textes: TextesSalle = {
    etapes: taches.map(
      (tache, i) => [tache, noms[i] ?? ''] as [string, string],
    ),
    paroles: roles.map((r) => `${r}.`),
    dossier: `${t('dossier')} · ${analyse.perimetre.tendance.nom.toUpperCase()}`,
    mur: t('sillage_labo'),
    cafe: t('cafe').toUpperCase(),
    passe: t('voici_le_dossier'),
    reveil: t('reveil_agent'),
    debout: t('debout_dossier'),
    conclusion: t('a_vous_de_trancher'),
    ronchon: [t('ronchon_1'), t('ronchon_2'), t('ronchon_3')],
    discussion: [
      [t('discussion_a1'), t('discussion_a2'), t('discussion_a3')],
      [t('discussion_b1'), t('discussion_b2'), t('discussion_b3')],
    ],
    etats: {
      travaille: t('etat_travaille'),
      dort: t('etat_dort'),
      cafe: t('etat_cafe'),
      rale: t('etat_rale'),
      discute: t('etat_discute'),
      observe: t('etat_observe'),
      etire: t('etat_etire'),
      celebre: t('etat_celebre'),
      deplace: t('etat_deplace'),
      fini: t('etat_fini'),
      attend: t('etat_attend'),
    },
  };

  return (
    <>
      <div className="head">
        <div>
          <div className="eyebrow">
            {t('analyse')} · {analyse.perimetre.tendance.nom.toLowerCase()}
            {analyse.perimetre.marche && ` · ${analyse.perimetre.marche}`}
          </div>
          <h2 className="t">{t('la_salle_des_agents')}</h2>
          <p className="lede">{t('cinq_agents_travaillent_a_la_chaine')}</p>
        </div>
        <span className={`chip ${terminee ? 'go' : 'wait'}`}>
          {td(terminee ? 'Analyse terminée' : 'Analyse en cours')}
        </span>
      </div>

      <div className="pipe" role="list" aria-label={t('agents')}>
        {analyse.agents.map((a, i) => (
          <div
            key={a.nom}
            role="listitem"
            className={`st${a.statut === 'en_cours' ? ' on' : ''}${a.statut === 'termine' ? ' done' : ''}`}
          >
            <b>
              {i + 1} · {taches[i]}
            </b>
            <span>{a.nom}</span>
          </div>
        ))}
      </div>

      <div className="g2">
        <SalleAgents etape={etape} rejeu={rejeu} textes={textes} />
        <div className="feed" aria-live="polite">
          {terminee
            ? [...messages].reverse().map((m) => {
                const i = noms.indexOf(m.agent);
                return (
                  <div key={m.tour} className="msg">
                    <div className="h">
                      <p className="w">
                        <span
                          className="ico"
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: 6,
                            background: `rgba(${TEINTES[i] ?? '201,204,214'},.35)`,
                            fontSize: 11,
                          }}
                        >
                          {m.tour}
                        </span>
                        {m.agent}
                      </p>
                      {m.sources.length > 0 && (
                        <button
                          type="button"
                          className="src"
                          onClick={() => setOuvert(m)}
                        >
                          {m.sources[0].editeur}
                          {m.sources.length > 1 && ` +${m.sources.length - 1}`}
                        </button>
                      )}
                    </div>
                    <p>{m.contenu}</p>
                  </div>
                );
              })
            : analyse.agents
                .map((a, i) => ({ a, i }))
                .filter(({ a }) => a.statut !== 'en_attente')
                .reverse()
                .map(({ a, i }) => (
                  <div key={a.nom} className="msg">
                    <div className="h">
                      <p className="w">
                        <span
                          className="ico"
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: 6,
                            background: `rgba(${TEINTES[i]},.35)`,
                            fontSize: 11,
                          }}
                        >
                          {i + 1}
                        </span>
                        {a.nom}
                      </p>
                    </div>
                    <p>{roles[i]}…</p>
                  </div>
                ))}
        </div>
      </div>

      <div className="foot">
        <button
          type="button"
          className="btn ghost"
          onClick={() => setRejeu((r) => r + 1)}
        >
          {td('Rejouer')}
        </button>
        {terminee ? (
          <Link href={`/analyses/${analyse.id}/constellation`} className="btn">
            {t('voir_la_constellation')}
          </Link>
        ) : (
          <button type="button" className="btn" disabled>
            {t('voir_la_constellation')}
          </button>
        )}
      </div>

      {terminee && messages.length > 0 && (
        <section style={{ marginTop: 28 }}>
          <div className="eyebrow">{t('le_tour_de_table_tour_par_tour')}</div>
          <TourDeTable messages={messages} onOuvrir={setOuvert} />
        </section>
      )}

      <DetailMessage
        messages={messages}
        message={ouvert}
        onFermer={() => setOuvert(null)}
      />
    </>
  );
}
