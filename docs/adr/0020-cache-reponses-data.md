# 0020. Servir en production les réponses pré-calculées de la Data, depuis un cache en base

- Statut : acceptée
- Date : 2026-12-06 (décision prise le 2026-12-02, PR #202, détachée de l'ADR 0019)
- Décideurs : Kuami (tech-lead), équipe Data

## Contexte

En local, l'API appelle le service Data (modèles M1 à M5) derrière un tunnel ngrok (ADR 0017) : environ 2 minutes par analyse. La production doit répondre du 3 au 31 décembre, sans nos machines, à 0 €, sans GPU (ADR 0019). La Data a livré avec le contrat v0.3.2 les réponses de ses modèles pour 30 tendances (`ia/exemples/`, 1,6 Mo, #216). Le parcours de démo passe par ces tendances.

## Options

1. Héberger le service Data : il faudrait un GPU, et Render n'offre que 512 Mo. Hors budget.
2. Une API de LLM commerciale : payante à l'usage, et le verdict viendrait d'un LLM, pas de M2 comme l'a choisi la Data.
3. Le tunnel ngrok seul : 0 €, mais la machine de la Data devrait rester allumée un mois, et une analyse prend 2 minutes. Gardé en option, par `DATA_URL`.
4. Le simulateur seul (ADR 0005) : stable, mais il ne montre pas les modèles. Gardé comme dernier repli.
5. Un cache des vraies réponses de la Data, en base : 0 €, immédiat, reproductible. Il ne couvre que les tendances pré-calculées.

## Décision

Nous choisissons le cache (option 5), parce que c'est la seule option à 0 € qui montre les sorties réelles des modèles de la Data.

- `ANALYSE_CACHE=actif` sans `DATA_URL` : l'API sert l'analyse gardée dans `copies_sillage` (provenance `copie`), sinon elle simule.
- La clé est le slug, pour la demande par défaut seulement (24 mois, sans comparaison). L'entrée est un choix dans un catalogue fermé : une empreinte du texte saisi ne servirait à rien.
- À chaque démarrage, `db:seed:prod` recharge les tables de cache depuis `ia/exemples/` et `ia/maquette/`. Les décisions des utilisateurs ne sont pas touchées.
- L'écran affiche la provenance donnée par l'API : « Réponse pré-calculée · service Data » ou « Analyse simulée ».

## Conséquences

- Positives : une réponse immédiate et identique à chaque passage du jury, qui vient des vrais modèles.
- Négatives, à accepter : seules 30 tendances sont couvertes, et la demande par défaut ; un rejeu sur 6 ou 12 mois est simulé. Les réponses sont figées au 02/12. `copies_sillage` ne garde ni la date ni la version des modèles (`meta`).
- À revoir si : la Data héberge son service (il suffira de `DATA_URL`), ou si l'entrée devient un texte libre.
