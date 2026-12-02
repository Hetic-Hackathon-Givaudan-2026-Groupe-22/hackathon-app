'use client';

import { useTd } from '@/lib/traduction';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { apiPost } from '@/lib/api';
import {
  type Canal,
  CANAUX,
  dateCourte,
  type Equipe,
  listeDestinataires,
  type Plan,
} from '@/lib/plan';
import { libelleVerdict } from '@/lib/verdict';

type Confirmation = {
  canal: string;
  nombre: number;
  envoyeeLe: string;
  simule: boolean;
};

// « Message à l'équipe » de la maquette finale (sendCard) : le canal, le
// message prérempli, « Envoyer à ce pôle ». L'alerte est enregistrée par
// l'API ; l'envoi lui-même est simulé et le dit (US-29, ADR 0015).
export function EnvoiAlerte({
  id,
  plan,
  equipe,
  envoye,
  onEnvoye,
}: {
  id: string;
  plan: Plan;
  equipe: Equipe;
  envoye: boolean;
  onEnvoye: (canal: string) => void;
}) {
  const td = useTd();
  const t = useTranslations();
  const [canal, setCanal] = useState<Canal>('teams');
  const [saisie, setSaisie] = useState('');
  const a0 = equipe.actions[0];
  const [message, setMessage] = useState(() =>
    t('plan_message_modele', {
      tendance: plan.tendance,
      verdict: td(libelleVerdict(plan.verdict)).toLowerCase(),
      conclusion: equipe.conclusion,
      action: (a0?.texte ?? '').toLowerCase(),
      date: a0 ? dateCourte(a0.echeance) : '',
    }),
  );
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  // Teams et Slack : le destinataire du pôle ; l'e-mail demande des adresses
  const destinataires =
    canal === 'email' ? listeDestinataires(saisie) : [equipe.destinataire];
  const nomCanal = td(CANAUX.find((c) => c.cle === canal)!.nom);

  async function envoyer() {
    setEnvoi(true);
    setErreur(null);
    const lien = `${window.location.origin}/analyses/${id}`;
    try {
      await apiPost<Confirmation>(
        `/analyses/${encodeURIComponent(id)}/plan/alertes`,
        { canal, destinataires, lien },
      );
      onEnvoye(nomCanal);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <div className="card" id="sendCard">
      <h3>{t('plan_envoyer_a', { nom: equipe.nom })}</h3>
      <div className="note">
        {t('plan_destinataire')}{' '}
        <b style={{ color: 'var(--ink)' }}>{equipe.destinataire}</b>
      </div>
      <div className="chs" id="chs" role="radiogroup" aria-label={t('canal')}>
        {CANAUX.map((c) => (
          <button
            key={c.cle}
            type="button"
            role="radio"
            aria-checked={canal === c.cle}
            className={`chx${envoye && canal === c.cle ? ' sent' : ''}`}
            data-c={c.nom}
            onClick={() => setCanal(c.cle)}
          >
            <span className="ico" style={{ background: c.ico[1] }}>
              {c.ico[0]}
            </span>
            {td(c.nom)}
          </button>
        ))}
      </div>
      {canal === 'email' && (
        <>
          <label className="eyebrow" htmlFor="pdest">
            {t('destinataires')}
          </label>
          <input
            id="pdest"
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            placeholder={td(CANAUX.find((c) => c.cle === canal)!.aide)}
          />
        </>
      )}
      <label className="eyebrow" htmlFor="pmsg">
        {t('plan_message')}
      </label>
      <textarea
        id="pmsg"
        rows={10}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
      />
      <p className="note" style={{ margin: 0 }}>
        {t('plan_joint_note')}
      </p>
      {erreur && (
        <p className="hint" role="alert">
          {erreur}
        </p>
      )}
      <button
        className={`btn${envoye ? ' ok' : ''}`}
        id="sendOne"
        type="button"
        onClick={envoyer}
        disabled={envoi || destinataires.length === 0}
      >
        {envoi
          ? td('Envoi…')
          : envoye
            ? t('plan_renvoyer')
            : t('plan_envoyer_pole')}
      </button>
    </div>
  );
}
