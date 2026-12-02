'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { useDerniereAnalyse } from '@/lib/derniere-analyse';
import { cheminVue, ETAPES, placerCarte, sommaire } from '@/lib/visite';
import { EVENEMENT_VISITE } from './en-tete';

// Visite guidée de la maquette finale (#tour, US-37) : une étape par action,
// le reste de l'écran s'assombrit, on peut cliquer partout. Elle passe d'un
// écran à l'autre sur la dernière analyse ouverte. Lecture vocale (US-61).
export function VisiteGuidee() {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const chemin = usePathname();
  const analyse = useDerniereAnalyse();
  const [actif, setActif] = useState(false);
  const [i, setI] = useState(0);
  const [toc, setToc] = useState(false);
  const [voix, setVoix] = useState(false);
  const retour = useRef<string | null>(null);
  const refTrou = useRef<HTMLDivElement>(null);
  const refCarte = useRef<HTMLDivElement>(null);
  const refSuivant = useRef<HTMLButtonElement>(null);
  const n = ETAPES.length;
  const etape = ETAPES[i];
  const titre = t(`vg_${i}_h` as never);
  const texte = t(`vg_${i}_p` as never);

  // tourPlace : le trou autour de l'élément, la carte à côté
  const placer = useCallback(() => {
    const trou = refTrou.current;
    const carte = refCarte.current;
    if (!trou || !carte) return;
    const el = etape.cible ? document.querySelector(etape.cible) : null;
    const vw = innerWidth;
    const vh = innerHeight;
    const cw = carte.offsetWidth;
    const ch = carte.offsetHeight;
    if (!el) {
      trou.classList.add('none');
      carte.style.left = `${(vw - cw) / 2}px`;
      carte.style.top = `${Math.max(16, (vh - ch) / 2)}px`;
      return;
    }
    trou.classList.remove('none');
    const r = el.getBoundingClientRect();
    const p = etape.pad ?? 6;
    const L = Math.max(6, r.left - p);
    const T = Math.max(6, r.top - p);
    const W = Math.min(vw - 12, r.width + p * 2);
    const H = Math.min(vh - 12, r.height + p * 2);
    Object.assign(trou.style, {
      left: `${L}px`,
      top: `${T}px`,
      width: `${W}px`,
      height: `${H}px`,
    });
    const { x, y } = placerCarte(
      { L, T, W, H },
      { w: cw, h: ch },
      { w: vw, h: vh },
    );
    carte.style.left = `${x}px`;
    carte.style.top = `${y}px`;
  }, [etape]);

  // Comme tourShow : on change d'écran au changement d'étape seulement ;
  // pendant la visite, on peut cliquer partout sans être ramené
  const montrerEtape = useCallback(
    (k: number) => {
      const j = Math.max(0, Math.min(n - 1, k));
      setI(j);
      const v = cheminVue(ETAPES[j].vue, analyse?.id ?? null);
      if (v !== chemin) router.push(v);
    },
    [n, analyse, chemin, router],
  );

  // Démarrage depuis « Visite guidée » ou « Revoir la visite guidée »
  useEffect(() => {
    const demarrer = () => {
      retour.current = chemin;
      setToc(false);
      setActif(true);
      montrerEtape(0);
    };
    addEventListener(EVENEMENT_VISITE, demarrer);
    return () => removeEventListener(EVENEMENT_VISITE, demarrer);
  }, [chemin, montrerEtape]);

  // Chaque étape : l'élément centré et entouré, dès qu'il est à l'écran
  useEffect(() => {
    if (!actif) return;
    let essais = 0;
    let minuteur = 0;
    const montrer = () => {
      const el = etape.cible ? document.querySelector(etape.cible) : null;
      // L'écran charge ses données : on attend l'élément jusqu'à 3 s
      if (etape.cible && !el && essais++ < 30) {
        minuteur = window.setTimeout(montrer, 100);
        return;
      }
      el?.scrollIntoView({ block: 'center', behavior: 'auto' });
      minuteur = window.setTimeout(placer, 60);
    };
    montrer();
    return () => clearTimeout(minuteur);
  }, [actif, chemin, etape, placer]);

  useEffect(() => {
    if (!actif) return;
    addEventListener('resize', placer);
    addEventListener('scroll', placer, { passive: true });
    return () => {
      removeEventListener('resize', placer);
      removeEventListener('scroll', placer);
    };
  }, [actif, placer]);

  // tourSpeak : l'étape lue à voix haute, si la lecture est allumée
  useEffect(() => {
    if (!actif || !voix || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(`${titre}. ${texte}`);
    u.lang = locale === 'en' ? 'en-GB' : 'fr-FR';
    speechSynthesis.speak(u);
    return () => speechSynthesis.cancel();
  }, [actif, voix, titre, texte, locale]);

  const finir = useCallback(() => {
    setActif(false);
    setVoix(false);
    const r = retour.current;
    router.push(r && r !== '/' ? r : '/tendances');
  }, [router]);

  const aller = montrerEtape;

  useEffect(() => {
    if (!actif) return;
    refSuivant.current?.focus();
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finir();
      if (e.key === 'ArrowRight') {
        if (i >= n - 1) finir();
        else aller(i + 1);
      }
      if (e.key === 'ArrowLeft' && i > 0) aller(i - 1);
    };
    addEventListener('keydown', touche);
    return () => removeEventListener('keydown', touche);
  }, [actif, i, n, aller, finir]);

  if (!actif) return null;

  return (
    <div
      className="tour"
      id="tour"
      role="dialog"
      aria-modal="false"
      aria-live="polite"
    >
      <div className="tour-hole none" id="tourHole" ref={refTrou} />
      <div className="tour-card" id="tourCard" ref={refCarte}>
        <div className="tour-bar">
          <i id="tourBar" style={{ width: `${((i + 1) / n) * 100}%` }} />
        </div>
        <span className="k" id="tourK">
          {t('vg_etape', {
            k: t(`vg_k_${etape.rubrique}` as never),
            i: i + 1,
            n,
          })}
        </span>
        <h3 id="tourT">{titre}</h3>
        <p id="tourP">{texte}</p>
        <div className="tour-toc" id="tourToc" hidden={!(i === 0 || toc)}>
          {sommaire().map((s) => (
            <button
              key={s.rubrique}
              type="button"
              data-tj={s.debut}
              onClick={() => {
                setToc(false);
                aller(s.debut);
              }}
            >
              {t(`vg_k_${s.rubrique}` as never)}
              <span>{t('vg_n_etapes', { n: s.n })}</span>
            </button>
          ))}
        </div>
        <div className="tour-f">
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <button
              className="tour-v"
              type="button"
              id="tourV"
              aria-pressed={voix}
              aria-label={t('vg_lire')}
              title={t('vg_lire_titre')}
              onClick={() => setVoix((v) => !v)}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ display: 'block', margin: 'auto' }}
              >
                <path d="M11 5 6 9H3v6h3l5 4z" />
                <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                <path d="M18.5 5.5a9 9 0 0 1 0 13" />
              </svg>
            </button>
            <button
              className="tour-tocb"
              type="button"
              id="tourTocB"
              onClick={() => setToc((o) => !o)}
            >
              {t('vg_sommaire')}
            </button>
            <button className="tour-x" type="button" id="tourX" onClick={finir}>
              {t('vg_quitter')}
            </button>
          </div>
          <div className="r">
            <button
              className="btn ghost sm"
              type="button"
              id="tourPrev"
              disabled={i === 0}
              onClick={() => aller(i - 1)}
            >
              {t('vg_precedent')}
            </button>
            <button
              className="btn sm"
              type="button"
              id="tourNext"
              ref={refSuivant}
              onClick={() => (i >= n - 1 ? finir() : aller(i + 1))}
            >
              {i === n - 1
                ? t('vg_terminer')
                : i === 0
                  ? t('vg_commencer')
                  : t('vg_suivant')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
