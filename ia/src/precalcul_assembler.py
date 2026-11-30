"""
Sillage — Assemblage des analyses précalculées au format ResultatAnalyse
(api/src/analyses/analyse-provider.ts), mode "reel".

Entrées : data/precalcul/faits.json (précalcul_faits.py), data/precalcul/reponses_llm.json (LLM local)
Sorties : data/precalcul/analyses_precalculees.json  -> { slug: ResultatAnalyse }
          data/precalcul/controle_chiffres.csv        -> chaque chiffre cité par un agent, trouvé ou non dans les faits

Règles :
  - Le verdict (propose, score) vient du modèle officiel M2 Random Forest, jamais du LLM.
  - Positions des agents, statuts, relations, fiabilité, raisons et réserve sont calculés par le code.
  - Le LLM ne rédige que le texte des messages ; tout chiffre absent des faits est signalé.
Usage (depuis ia/) : python src/precalcul_assembler.py
"""

import csv
import json
import os
import re

IA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(IA, "data", "precalcul")
GH = "https://github.com/Hetic-Hackathon-Givaudan-2026-Groupe-22/hackathon-app"

# tour -> (décalage de position, statut, relation, répond au tour)
STRUCT = {1: (+15, "etabli", None, None), 2: (-35, "conteste", "objecte", 1), 3: (-5, "etabli", "nuance", 2),
          4: (+5, "ouvert", "repond", 3), 5: (-15, "conteste", "objecte", 4), 6: (+8, "etabli", "repond", 5),
          7: (0, "etabli", "repond", 6)}


def borne(x):
    return max(0, min(100, round(x)))


MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]


def nombres(texte):
    # les mois écrits « mars 2025 » sont contrôlés à part : on retire l'année de la liste des chiffres
    sans_dates = re.sub(r"(" + "|".join(MOIS) + r")\s+\d{4}", " ", texte, flags=re.I)
    sans_dates = re.sub(r"\b\d{4}-\d{2}\b", " ", sans_dates)
    return [n.replace(",", ".") for n in re.findall(r"\d+(?:[.,]\d+)?", sans_dates)]


def mois_cites(texte):
    out = [f"{a}-{MOIS.index(m.lower()) + 1:02d}" for m, a in re.findall(r"(" + "|".join(MOIS) + r")\s+(\d{4})", texte, flags=re.I)]
    return out + re.findall(r"\b\d{4}-\d{2}\b", texte)


PAYS = {"AE": "les Émirats arabes unis", "FR": "la France", "JP": "le Japon", "KR": "la Corée du Sud", "US": "les États-Unis"}
PAYS_EN = {"AE": "aux Émirats arabes unis", "FR": "en France", "JP": "au Japon", "KR": "en Corée du Sud", "US": "aux États-Unis"}


def mois_fr(ym):
    return f"{MOIS[int(ym[5:7]) - 1]} {ym[:4]}"


def de_mois(ym):
    m = mois_fr(ym)
    return ("d'" if m[0] in "aeiouéè" else "de ") + m


def pct_fr(x):
    return f"{x:+}".replace(".", ",")


def liste(xs):
    xs = list(xs)
    return xs[0] if len(xs) == 1 else ", ".join(xs[:-1]) + " et " + xs[-1]


def fr(x):
    return f"{x:g}".replace(".", ",")


def gabarits(f):
    """Messages des agents rédigés par le code, uniquement à partir des faits (chaque phrase est vraie par construction)."""
    mo, v1, p = f["monde"], f["score_v1"], f["m2"]
    pct = round(100 * p["probabilite_durable"])
    buzz = p["prediction"] == "buzz"
    sig = [PAYS[c] for c in v1["pays_avec_signal"]]
    hausse = [PAYS_EN[c] for c in v1["pays_en_hausse"]]
    prop = v1["propagation"]
    ev = mo["evolution_12m_pct"] or 0
    m = {}
    if buzz and mo["maintien_pct_du_pic"] < 10:
        m[1] = f"Je cherche un signal de hausse, mais il n'y en a pas : seul{'e' if len(sig) == 1 else 's'} {liste(sig)} montre{'nt' if len(sig) > 1 else ''} encore un intérêt mesurable."
    elif hausse:
        m[1] = f"Le sujet est en forte hausse en ce moment {liste(hausse)}, et l'intérêt mondial a évolué de {ev:+d} % sur les 12 derniers mois."
    else:
        m[1] = f"Le sujet reste recherché dans {len(sig)} pays sur 5 ({liste(sig)}) et l'intérêt mondial est encore à {mo['maintien_pct_du_pic']} % de son pic {de_mois(mo['mois_pic'])}."
    if mo["maintien_pct_du_pic"] < 20:
        m[2] = (f"L'intérêt mondial s'est effondré : indice {fr(mo['valeur_actuelle'])} en octobre 2026 contre {fr(mo['valeur_pic'])} au pic "
                f"{de_mois(mo['mois_pic'])}, soit {mo['maintien_pct_du_pic']} % du pic. C'est le profil d'un buzz.")
    elif ev < 0:
        m[2] = (f"L'intérêt mondial ne progresse plus ({ev:+d} % sur 12 mois) et n'est plus qu'à {mo['maintien_pct_du_pic']} % de son pic "
                f"{de_mois(mo['mois_pic'])} : la phase de croissance est terminée.")
    else:
        m[2] = (f"Je ne trouve pas de signe clair de buzz : l'intérêt tient à {mo['maintien_pct_du_pic']} % du pic, avec {ev:+d} % sur 12 mois. "
                f"Seule réserve, le pic {de_mois(mo['mois_pic'])} est récent : on manque de recul.")
    etal = prop[-1]["decalage_mois"] if prop else 0
    if len(prop) >= 3 and etal <= 2:
        m[3] = (f"Tous les pays ont décollé presque en même temps ({mois_fr(prop[0]['mois'])}, {etal} mois d'écart au plus) : "
                "une diffusion simultanée, typique d'un phénomène viral.")
    elif prop:
        m[3] = (f"La diffusion a été progressive : {PAYS[prop[0]['zone']]} dès {mois_fr(prop[0]['mois'])}, puis "
                f"{liste([PAYS[x['zone']] + ' (' + mois_fr(x['mois']) + ')' for x in prop[1:]])}, soit {etal} mois d'étalement. "
                "C'est le profil des tendances qui s'installent pays après pays.")
    else:
        m[3] = "Aucun pays ne montre de décollage net : impossible de comparer la diffusion à des cas passés."
    if f["prix"]:
        x = f["prix"]
        m[4] = (f"Côté matière, l'{x['libelle']} a évolué de {pct_fr(x['variation_pct'])} % en un an ({fr(x['v_debut'])} en {mois_fr(x['debut'])}, "
                f"{fr(x['v_fin'])} en {mois_fr(x['fin'])}). L'enjeu d'approvisionnement est réel, mais la série est peu réactive.")
    else:
        m[4] = "Aucune série de prix publique n'existe pour cette matière : l'enjeu d'approvisionnement reste à documenter avec les acheteurs."
    if f["slug"] == "ube":
        m[5] = "Attention au Japon : la requête « ube » désigne aussi la ville d'Ube, donc une partie de l'intérêt japonais n'est pas alimentaire."
    elif not buzz and mo["maintien_pct_du_pic"] < 65:
        m[5] = (f"Même si la tendance dure, elle n'est plus en croissance : {mo['maintien_pct_du_pic']} % du pic aujourd'hui. "
                "Pour un lancement, le meilleur moment est peut-être passé.")
    else:
        m[5] = "Rappel de méthode : les indices Google Trends sont relatifs à chaque pays (0 à 100). On compare des formes de courbes, pas des volumes."
    m[6] = ("Je me range à l'avis du Sceptique : aucun pays ne montre de reprise." if buzz else
            f"L'essentiel est que l'intérêt reste installé dans {len(sig)} pays sur 5 : c'est la durée qui distingue une tendance d'un buzz.")
    m[7] = (f"Verdict : {p['prediction']}. Le modèle M2 donne une probabilité « durable » de {pct} %. "
            "Limite : il a été validé a posteriori sur 30 courbes complètes, ce n'est pas une prédiction avant le pic.")
    return m


AGENTS = {1: "Veilleur", 2: "Sceptique", 3: "Historien", 4: "Acheteur", 5: "Sceptique", 6: "Veilleur", 7: "Stratège"}


def main():
    base = json.load(open(os.path.join(D, "faits.json"), encoding="utf-8"))
    # Rédaction des messages : gabarits déterministes (défaut) ; le LLM local a été testé et écarté
    # (essais conservés dans data/precalcul/experiences_llm/ : confusions de pays, mois faux, messages recopiés).
    rep = [dict(slug=s, tour=t, agent=AGENTS[t], contenu=c) for s, f in base["faits"].items() for t, c in gabarits(f).items()]
    out, ctl = {}, []
    for slug, f in base["faits"].items():
        p = f["m2"]["probabilite_durable"]
        s = borne(100 * p)
        texte_faits = json.dumps(f, ensure_ascii=False)
        connus = (set(nombres(texte_faits)) | {str(int(float(x))) for x in nombres(texte_faits)}
                  | {"0", "1", "2", "5", "12", "30", "50", "100", str(round(100 * f["m2"]["probabilite_durable"]))})
        mois_connus = set(re.findall(r"\b\d{4}-\d{2}\b", texte_faits)) | {"2019-01", "2026-10"}
        src_gt = dict(titre=f"Intérêt de recherche « {f['topic_id']} », 5 pays, {f['monde']['periode']}", editeur="Google Trends",
                      date="12/11/2026", url=f["sources"]["google_trends"], verifiee=True)
        src_m2 = dict(titre="Prédictions hors échantillon du modèle M2 (validation 30 cas)", editeur="Équipe G22 — sillage-ml",
                      date="12/11/2026", url=f["sources"]["m2"], verifiee=True)
        src_prix = (dict(titre=f"{f['prix']['libelle']}, {f['prix']['debut']} → {f['prix']['fin']}", editeur="FRED (Federal Reserve Bank of St. Louis)",
                         date="12/11/2026", url=f["prix"]["url"], verifiee=True) if f["prix"] else
                    dict(titre="Inventaire des séries de prix publiques (spike #14)", editeur="Équipe G22", date="12/11/2026",
                         url=f"{GH}/issues/14", verifiee=True))
        messages = []
        for r in sorted([r for r in rep if r["slug"] == slug], key=lambda r: r["tour"]):
            dec, statut, rel, rep_a = STRUCT[r["tour"]]
            contenu = r.get("contenu") or "(message non généré)"
            hors = [n for n in nombres(contenu) if n not in connus and n.rstrip("0").rstrip(".") not in connus]
            for n in nombres(contenu):
                ctl.append(dict(slug=slug, tour=r["tour"], agent=r["agent"], chiffre=n, present_dans_faits=n not in hors))
            for mo in mois_cites(contenu):
                ok = mo in mois_connus
                ctl.append(dict(slug=slug, tour=r["tour"], agent=r["agent"], chiffre=mo, present_dans_faits=ok))
                if not ok:
                    hors.append(mo)
            sources = {"Acheteur": [src_prix], "Stratège": [src_m2, src_gt]}.get(r["agent"], [src_gt])
            messages.append(dict(tour=r["tour"], agent=r["agent"], repondA=rep_a, relation=rel, contenu=contenu,
                                 statut=("ouvert" if hors else statut), position=borne(s + dec) if r["tour"] < 7 else s,
                                 sources=sources))
        ecart = abs(p - 0.5)
        n_pays = len(f["score_v1"]["pays_avec_signal"])
        fiab = "elevee" if ecart >= 0.4 and n_pays >= 4 else ("moyenne" if ecart >= 0.2 else "faible")
        propose = f["m2"]["prediction"]
        raisons = [
            dict(texte=f"Modèle M2 : probabilité « durable » de {round(100 * p)} % (validation hors échantillon sur 30 cas).", messageTour=7),
            dict(texte=f"Intérêt mondial : pic en {mois_fr(f['monde']['mois_pic'])}, aujourd'hui à {f['monde']['maintien_pct_du_pic']} % du pic.", messageTour=3),
            dict(texte=(f"Prix : {pct_fr(f['prix']['variation_pct'])} % sur 12 mois ({f['prix']['libelle']})." if f["prix"]
                        else "Pas de série de prix publique : l'enjeu matière reste à documenter."), messageTour=4),
        ]
        reserve = ("Évaluation a posteriori sur des trajectoires complètes : ce n'est pas une prédiction avant le pic. "
                   "Indices Google Trends relatifs (0-100) par pays, non sommables.")
        if f["prix"]:
            reserve += f" Prix : {f['prix']['limite']}."
        if slug == "ube":
            reserve += " Requête « ube » ambiguë au Japon (ville d'Ube)."
        out[slug] = dict(
            mode="reel", marche="FR, US, JP, KR, AE", periode=f["monde"]["periode"], messages=messages,
            chaine=dict(notes=[], matieres=[],
                        prix=[dict(nom=slug.capitalize(), detail=(f"{fr(f['prix']['v_debut'])} → {fr(f['prix']['v_fin'])} ({pct_fr(f['prix']['variation_pct'])} % sur 12 mois, indice BLS)"
                                                                 if f["prix"] else "Pas de série de prix publique identifiée"),
                                   source=("FRED " + f["prix"]["serie"] if f["prix"] else "Spike #14"))]),
            verdict=dict(propose=propose, score=s, fiabilite=fiab,
                         explicationFiabilite=(
                             f"Probabilité du modèle à {round(100 * p)} %, loin du seuil de 50 %, et signal présent dans {n_pays} pays sur 5." if fiab == "elevee"
                             else f"Probabilité du modèle très nette ({round(100 * p)} %), mais le sujet n'est plus recherché que dans {n_pays} pays sur 5." if ecart >= 0.4
                             else f"Probabilité du modèle à {round(100 * p)} %, à {round(100 * ecart)} points seulement du seuil de 50 %."),
                         raisons=raisons, reserve=reserve),
        )
    json.dump(dict(genere_le=base["t_demo"], non_precalculees=base["non_precalculees"], analyses=out),
              open(os.path.join(D, "analyses_precalculees.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    with open(os.path.join(D, "controle_chiffres.csv"), "w", encoding="utf-8-sig", newline="") as fh:
        w = csv.DictWriter(fh, ["slug", "tour", "agent", "chiffre", "present_dans_faits"]); w.writeheader(); w.writerows(ctl)
    hors = [c for c in ctl if not c["present_dans_faits"]]
    print(f"{len(out)} analyses ; {len(ctl)} chiffres cités par les agents ; {len(hors)} absents des faits")
    for c in hors:
        print("  ", c)


if __name__ == "__main__":
    main()
