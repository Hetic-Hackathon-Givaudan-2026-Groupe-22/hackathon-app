# Analyses précalculées (déploiement à 0 €, sans GPU)

Consigne de la semaine 2 : aucun serveur gratuit n'a de carte graphique. On précalcule donc hors ligne un jeu d'analyses qui montrent l'intelligence du produit. L'application les sert telles quelles, et pour une tendance non prévue elle affiche « disponible dans une version future ».

## Fichier à brancher (Tech)

`analyses_precalculees.json` :

```json
{
  "genere_le": "2026-10",
  "non_precalculees": { "fleur-oranger": "…raison…" },
  "analyses": { "<slug>": ResultatAnalyse, … }
}
```

- Chaque entrée de `analyses` suit **exactement** le type `ResultatAnalyse` de `api/src/analyses/analyse-provider.ts`, avec `mode: "reel"`.
- Slugs couverts (ceux du seed) : `pistache`, `matcha`, `dalgona`, `yuzu`, `ube`.
- `fleur-oranger` n'est **pas** précalculée : il n'y a ni série Google Trends ni prédiction M2. Il faut garder le simulateur, ou afficher « version future ».
- Suggestion d'intégration, sans toucher au front (ADR 0005) : un `AnalysePrecalculee implements AnalyseProvider` qui lit ce JSON, renvoie `analyses[slug]`, et sinon délègue à `AnalyseSimulee`. C'est à décider par la Tech.
- `chaine.notes` et `chaine.matieres` sont **vides** : nous n'avons pas de référentiel olfactif réel. Seul `chaine.prix` est rempli, avec la pistache (FRED) ou « pas de série publique ». À compléter par le Product, ou à garder depuis le simulateur en le marquant « démo ».

## D'où viennent les réponses

| Élément | Source | Calculé par |
|---|---|---|
| `verdict.propose`, `verdict.score` | **Modèle officiel M2 Random Forest** (sillage-ml), prédiction hors échantillon de la validation 30 cas | modèle |
| `verdict.fiabilite`, `explicationFiabilite` | écart de la probabilité au seuil de 50 % et nombre de pays avec signal | code |
| `messages` (5 agents, 7 tours) | faits Google Trends (5 pays, 2019 → 2026-10), propagation entre pays, prix FRED | **code** (gabarits par rôle) |
| `position`, `statut`, `relation` | règles fixes autour du score M2 | code |
| `raisons`, `reserve` | faits + limites connues (évaluation a posteriori, indices relatifs, ambiguïté « ube ») | code |

**Aucun texte n'est écrit à la main, aucun verdict n'est écrit par un LLM.** `controle_chiffres.csv` vérifie que chaque chiffre et chaque mois cités par un agent figurent dans les faits : **0 écart sur 89**.

## Pourquoi pas un LLM pour rédiger les messages ?

Testé deux fois avec le LLM local (qwen3.5:4b, température 0). Les essais sont conservés dans `experiences_llm/` :

- **Essai 1** (prompt par agent, sans historique) : codes pays confondus (« États-Unis » pour AE, les Émirats), pic passé présenté comme « attendu », mauvais mois (France « mai 2020 » au lieu d'avril), et les tours 5 et 6 identiques aux tours 2 et 1.
- **Essai 2** (avec l'historique du débat) : le modèle recopie presque mot pour mot le message précédent, et le Stratège contredit le modèle M2 (« le modèle M2 est erroné »).

Conclusion : pour la démo, rédaction par gabarits, vraie par construction. Le LLM reste une piste pour reformuler, sous contrôle automatique des chiffres.

## Régénérer

Depuis `ia/` :

```bash
python src/precalcul_faits.py data/precalcul/m2_predictions_30_oof.csv   # faits réels -> faits.json
python src/precalcul_assembler.py                                          # -> analyses_precalculees.json + controle_chiffres.csv
```

## Limites à dire au jury

- Le verdict M2 est **évalué a posteriori sur des courbes complètes** : ce n'est pas une prédiction avant le pic.
- Les indices Google Trends sont **relatifs à chaque pays** : on compare des formes de courbes, pas des volumes.
- Les dates d'apparition aux **Émirats arabes unis** sont peu fiables (requêtes à faible volume). L'historien les cite comme « premier pays », à prendre avec prudence.
- « ube » est ambigu au Japon (ville d'Ube).
