# 0017. Brancher l'API sur le contrat Data v0.3, avec repli précalculé puis simulé

- Statut : acceptée, remplace [0003](0003-service-data-sillage.md) et révise [0005](0005-analyse-simulee.md)
- Date : 2026-12-01
- Décideurs : Kuami (tech-lead), équipe Data (contrat v0.3.0 validé)

## Contexte

La Data livre `ia/openapi.yaml` v0.3.0. Le contrat ne se limite plus au score de `POST /sillage/score` (ADR 0003) : il couvre l'analyse complète (`POST /sillage/analyses`, débat des 5 agents, chaîne, verdict) et les données des écrans du design. Ces données sont le catalogue (`GET /sillage/tendances`), les courbes par pays (`/courbe`), la prévision (`/prevision`) et l'état des sources (`/health`). Le service tourne sur la machine de la Data, derrière un tunnel ngrok, et une analyse calculée à la demande prend environ 2 minutes. Seules les 5 tendances précalculées répondent en moins de 45 s. Notes, matières, villes et prochains marchés sont encore vides : le contrat les déclare dans `manquants`. Le front n'appelle que NestJS (`/api/…`).

## Options

1. NestJS appelle le service Data pour chaque donnée du contrat, avec un repli. L'analyse passe par le service, puis par la dernière copie reçue gardée en base, puis par `AnalyseSimulee`. Le catalogue est relayé, avec en repli la dernière copie en base. Le front ne change pas d'adresse, la démo tient quand le tunnel tombe. En contrepartie, la base doit tenir à jour une copie du catalogue.
2. NestJS ne lit le service Data que pour les analyses ; le seed recopie le reste du contrat dans la base. Aucune dépendance réseau hors des analyses. Les données de la Data se figent au moment du seed.
3. Le front appelle directement le service Data. Aucun code NestJS en plus. Il faudrait exposer l'URL ngrok au navigateur et gérer le CORS, contre la règle d'AGENTS.md : le front n'appelle que `/api/…`.

## Décision

Nous choisissons l'option 1. Le service Data reste la seule source des résultats des modèles. La démo ne dépend plus d'une machine allumée, grâce au repli sur la dernière copie puis au simulateur. Le front garde une seule API.

- `AnalyseProvider` devient asynchrone. `POST /api/analyses` crée l'analyse en attente et rend son identifiant ; `AnalyseSillage` appelle `POST /sillage/analyses` en arrière-plan, avec un délai d'attente de 60 s. Le front suit l'avancement par interrogation (ADR 0007).
- Si le service répond par une erreur (503, réponse hors contrat), l'API essaie son analyse précalculée, `GET /sillage/analyses/{slug}`, avec un délai court. S'il ne répond pas du tout (injoignable, délai dépassé), elle passe directement à la dernière analyse reçue du service pour cette tendance, gardée en base, puis à `AnalyseSimulee` (`mode: "dummy"`). Le précalcul et la copie ne servent que pour la demande par défaut (24 mois, sans comparaison) : un rejeu citerait sinon d'autres chiffres.
- Un refus du service (400 hors périmètre, 404 tendance inconnue, 422 données insuffisantes) n'est pas une panne : l'analyse passe en échec, avec le message de la Data affiché à l'écran.
- Chaque analyse garde sa provenance (`calculee`, `precalculee`, `copie` ou `simulee`), renvoyée par l'API ; son affichage dans le design viendra avec les écrans.
- Le catalogue, la fiche, les courbes, la prévision et l'état des sources passent par des routes NestJS qui relaient le service Data. Le catalogue relu est enregistré en base pour servir de repli. Le suivi des tendances par l'utilisateur reste en base.
- Un champ `null` du contrat s'affiche « à venir », avec la raison donnée dans `manquants`, jamais avec une valeur inventée. Notes et matières sont demandées au Product.
- L'URL du service vient de `DATA_URL` dans `api/.env`, jamais commitée.

## Conséquences

- Positives : les écrans du design reçoivent de vraies données (Google Trends par pays, prix FRED, phases M3) ; la démo continue sans le tunnel.
- Négatives, à accepter : un délai jusqu'à 60 s avant le repli ; une copie du catalogue et des analyses à rafraîchir, qui n'existe qu'après un premier appel réussi ; la Constellation reste partielle tant que le Product n'a pas fourni notes et matières.
- Constaté le 02/12/2026 : la v0.3.2 garde les mêmes schémas et passe à 30 tendances précalculées. La Data livre leurs réponses complètes dans `ia/exemples/`, que lisent les tests et le seed.
- À revoir si : la Data héberge son service hors de sa machine, ou si les notes et matières arrivent par un autre canal que le contrat.
