"""
Sillage — Précalcul des analyses (déploiement à 0 € sans GPU, consigne semaine 2).

Étape 1 : calcule les FAITS de chaque tendance de démonstration, uniquement à partir de données réelles :
  - verdict du modèle officiel M2 Random Forest (prédiction hors échantillon, validation 30 cas,
    sillage-ml/m2_classifier_v2/artifacts/comparison_v2/predictions_30_oof.csv) ;
  - indicateurs Google Trends (score v1 : durée, diffusion, propagation entre pays) ;
  - prix matières (FRED) quand une série publique existe.
Écrit data/precalcul/faits.json et data/precalcul/prompts.json (prompts des agents pour le LLM local).

Étape 2 (navigateur → Ollama local) : chaque prompt est envoyé au LLM, réponses dans reponses_llm.json.
Étape 3 : python src/precalcul_assembler.py → data/precalcul/analyses_precalculees.json
           (format ResultatAnalyse de api/src/analyses/analyse-provider.ts, mode "reel").

Usage (depuis ia/) : python src/precalcul_faits.py <chemin predictions_30_oof.csv>
"""

import json
import os
import sys

import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sillage_score import charger_google_trends, lire_export_google_trends, score  # noqa: E402

IA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(IA, "data", "precalcul")
T_DEMO = "2026-10"  # dernier mois complet disponible

# slug de l'application -> (topic_id des données, dossier Google Trends)
TENDANCES = {
    "pistache": ("pistachio", "raw/google_trends"),
    "matcha": ("matcha", "raw/google_trends"),
    "dalgona": ("dalgona_coffee", "raw/google_trends"),
    "yuzu": ("yuzu", "raw/google_trends/reference"),
    "ube": ("ube", "raw/google_trends/reference"),
}
NON_PRECALCULEES = {"fleur-oranger": "aucune série Google Trends collectée ni prédiction M2 : réponse réelle dans une version future"}

PRIX = {"pistache": ("WPU01190106", "indice des prix à la production de la pistache (BLS, États-Unis)", "série peu réactive : la valeur reste parfois identique plusieurs mois")}


def variation_12m(serie_id):
    d = pd.read_csv(os.path.join(IA, "raw", "prix", f"fred_{serie_id}.csv"))
    d.columns = ["date", "v"]
    d["v"] = pd.to_numeric(d.v, errors="coerce")
    d = d.dropna()
    fin = d.iloc[-1]
    debut = d[d.date <= str(int(fin.date[:4]) - 1) + fin.date[4:]].iloc[-1]
    return dict(debut=debut.date[:7], fin=fin.date[:7], v_debut=round(float(debut.v), 1), v_fin=round(float(fin.v), 1),
                variation_pct=round(100 * (fin.v / debut.v - 1), 1))


def stats_monde(topic, dossier):
    import glob
    f = sorted(glob.glob(os.path.join(IA, dossier, f"gt__{topic}__WORLD__*.csv")))
    if not f:  # lot P0 : série mondiale dans la comparaison
        s = lire_export_google_trends(os.path.join(IA, "raw/google_trends/gt__comparaison_monde__WORLD__2019-2026__monthly__001.csv"))
        nom = {"pistachio": "pistachio", "matcha": "matcha", "dalgona_coffee": "dalgona coffee"}[topic]
        s = [v for k, v in s.items() if k.startswith(nom + ":")][0]
    else:
        s = list(lire_export_google_trends(f[0]).values())[0]
    s = s[s.index <= pd.Period(T_DEMO, "M")]
    s = s[s.index >= pd.Period("2019-01", "M")]
    pic = s.idxmax()
    dernier12 = s.iloc[-12:].mean()
    prec12 = s.iloc[-24:-12].mean()
    return dict(mois_pic=str(pic), valeur_pic=float(s.max()), valeur_actuelle=float(s.iloc[-1]),
                maintien_pct_du_pic=round(100 * s.iloc[-1] / s.max()),
                evolution_12m_pct=round(100 * (dernier12 / prec12 - 1)) if prec12 > 0 else None,
                periode="2019-01 → " + T_DEMO)


def main(oof_path):
    os.makedirs(OUT, exist_ok=True)
    oof = pd.read_csv(oof_path).set_index("topic_id")
    man = pd.concat([pd.read_csv(os.path.join(IA, "metadata", f), encoding="utf-8-sig", dtype=str)
                     for f in ["search_manifest_google_trends.csv", "search_manifest_reference.csv"]]).fillna("")
    faits = {}
    for slug, (topic, dossier) in TENDANCES.items():
        series = charger_google_trends(topic, dossier=os.path.join(IA, dossier))
        sc = score(series, T_DEMO)
        m2 = oof.loc[topic]
        url_gt = man[(man.topic_id == topic) & (man.country_iso2 == "")].source_url
        url_gt = url_gt.iloc[0] if len(url_gt) else f"https://trends.google.com/trends/explore?q={topic}"
        f = dict(
            slug=slug, topic_id=topic,
            m2=dict(modele="M2 Random Forest (équipe G22)", probabilite_durable=round(float(m2.score_tendance_non_calibre), 3),
                    prediction=("durable" if m2.prediction_oof == "tendance" else "buzz"),
                    label_reference=m2.label_reference, correct=bool(m2.correct_oof),
                    protocole="validation Leave-One-Topic-Out sur 30 cas, évaluation a posteriori (trajectoires complètes)"),
            score_v1=dict(score=sc["score"], duree=sc["composantes"]["duree"], geographie=sc["composantes"]["geographie"],
                          verdict=sc["verdict_propose"], pays_avec_signal=sc["zones_avec_signal"],
                          pays_en_hausse=sc["zones_en_hausse"], propagation=sc["propagation"]),
            monde=stats_monde(topic, dossier),
            sources=dict(google_trends=url_gt,
                         m2="https://github.com/Hetic-Hackathon-Givaudan-2026-Groupe-22/hackathon-app/blob/develop/sillage-ml/m2_classifier_v2/artifacts/comparison_v2/predictions_30_oof.csv"),
        )
        if slug in PRIX:
            sid, lib, lim = PRIX[slug]
            f["prix"] = dict(serie=sid, libelle=lib, limite=lim, url=f"https://fred.stlouisfed.org/series/{sid}", **variation_12m(sid))
        else:
            f["prix"] = None
        faits[slug] = f
    json.dump(dict(t_demo=T_DEMO, faits=faits, non_precalculees=NON_PRECALCULEES),
              open(os.path.join(OUT, "faits.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)

    # Prompts : un par agent et par tour, avec uniquement les faits ci-dessus
    TOURS = [(1, "Veilleur", "Repère les signaux de hausse"), (2, "Sceptique", "Cherche les signes d'un buzz passager"),
             (3, "Historien", "Compare aux tendances passées"), (4, "Acheteur", "Mesure l'enjeu matières et prix"),
             (5, "Sceptique", "Cherche les signes d'un buzz passager"), (6, "Veilleur", "Repère les signaux de hausse"),
             (7, "Stratège", "Propose le verdict")]
    prompts = []
    for slug, f in faits.items():
        resume = json.dumps({k: v for k, v in f.items() if k not in ("sources", "slug", "topic_id")}, ensure_ascii=False)
        for tour, agent, role in TOURS:
            prompts.append(dict(slug=slug, tour=tour, agent=agent, prompt=(
                f"Tu es l'agent « {agent} » ({role}) d'un comité d'analyse de tendances alimentaires pour un fabricant d'arômes. "
                f"Tendance : {slug}. Voici les SEULS faits disponibles (JSON) :\n{resume}\n\n"
                "Règles : 2 phrases maximum, en français. N'utilise QUE des chiffres, pays et mois présents dans les faits. "
                "N'invente aucun chiffre, aucune source, aucun événement. "
                + ("Si les faits ne contiennent pas de prix, dis qu'aucune série de prix publique n'est disponible. " if agent == "Acheteur" else "")
                + ("Conclus par le verdict du modèle M2 et sa limite principale. " if agent == "Stratège" else "")
                + "Réponds en JSON : {\"contenu\": \"...\"}")))
    json.dump(prompts, open(os.path.join(OUT, "prompts.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for s, f in faits.items():
        print(s, "M2", f["m2"]["prediction"], f["m2"]["probabilite_durable"], "| v1", f["score_v1"]["score"], f["score_v1"]["verdict"],
              "| monde pic", f["monde"]["mois_pic"], "maintien", f["monde"]["maintien_pct_du_pic"], "% evol12m", f["monde"]["evolution_12m_pct"],
              "| prix", f["prix"]["variation_pct"] if f["prix"] else None)
    print(len(prompts), "prompts")


if __name__ == "__main__":
    main(sys.argv[1])
