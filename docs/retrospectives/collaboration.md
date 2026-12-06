# Rétrospective : la collaboration

- Équipe : G22, Sillage (Givaudan AI Innovation Challenge, thème 3)
- Auteurs : Kuami (tech-lead)
- Période : du 9 novembre au 6 décembre 2026

## Le contexte

Trois équipes : la Tech (API, front, déploiement), le Product (stories et design) et la Data (modèles M1 à M5, contrat `ia/openapi.yaml`). Le plan de départ : la Data expose ses modèles par un contrat d'API, la Tech les branche, le Product fournit le parcours et le design.

Notre difficulté principale n'a pas été technique : **nous n'avons pas assez communiqué**, et nous avons commencé à construire sans nous être mis d'accord sur le modèle de données.

## La chronologie

| Date  | Fait                                                                                                             | Lien                |
| ----- | ---------------------------------------------------------------------------------------------------------------- | ------------------- |
| 10/11 | Premier contrat Data : un score, sans modèle de données commun                                                   | ADR 0003            |
| 12/11 | Le design du prototype est intégré tel qu'il est livré                                                           | ADR 0011            |
| 01/12 | Le contrat change de nature : l'analyse complète et les données des écrans ; le design est réintégré vue par vue | ADR 0017, #187–#192 |
| 02/12 | Deux nouvelles versions du contrat ; 6 tendances arrivent sans famille et la Constellation reste vide            | #207, #216, #218    |
| 03/12 | Un second contrat pour les chiffres des écrans (v0.4.0) ; test du produit en ligne avec le Product               | #242, #244          |

## Avec la Data/IA

**Ce qui a marché** : la Data livrait avec chaque version du contrat des réponses d'exemple (`ia/exemples/`). Le front a pu avancer sans attendre le service, et ces réponses sont devenues le cache de production (ADR 0020).

**La difficulté** : nous avons accepté un contrat avant de convenir ensemble d'un modèle de données (ce qu'est une tendance, une famille, un pays, une analyse, un verdict). Le contrat a donc changé au fil des livraisons : un score le 10/11, l'analyse complète le 01/12, un second contrat pour les écrans le 03/12. Les écarts se voyaient tard, parfois en ligne (#218).

**Ce que j'ai fait, et le résultat** : j'ai intégré chaque version le jour même, avec une validation de chaque réponse et une chaîne de repli (ADR 0017). Le produit en ligne montre les vraies réponses des modèles, mais au prix de reprises répétées.

**Ma part** : c'était à moi de demander ce modèle de données avant d'accepter le contrat, et de l'écrire avec la Data.

## Avec le Product

**La vision** : aider une analyste Consumer Insights à distinguer un buzz d'une tendance durable. Le parcours prioritaire : Tendances, Analyse, Verdict.

**La difficulté** : le Product a produit le design, puis je l'ai intégré, sans que nous l'ayons discuté avant : ce qui est faisable, et quelles données chaque écran affiche. Certains écrans attendaient des chiffres que la Data ne fournissait pas encore.

**Les arbitrages et leur issue** : ces écrans affichent « À venir » plutôt que des chiffres inventés, et ce qui est simulé est signalé. Le 03/12, le Product a testé le produit en ligne ; ses retours ont été corrigés le jour même (#244). C'est le moment où nous avons le mieux communiqué.

**Ma part** : je n'ai pas réuni le Product et la Data pour valider un écran avant de l'intégrer.

## Mes décisions de tech-lead

- **Celles qui ont marché** :
  - Écrire chaque décision dans un ADR (21 au total) : quand le contrat changeait, la raison des choix restait lisible pour toute l'équipe.
  - Exiger des réponses d'exemple avec le contrat : le front avançait sans attendre le service Data.
  - Une chaîne de repli derrière le service Data (ADR 0017) : l'écran n'est jamais resté vide quand la machine de la Data était éteinte.
  - Un démarrage en une commande, `docker compose up` (ADR 0010, 12/11) : chacun pouvait lancer le produit complet sur sa machine.
  - La mise en ligne avec le cache des réponses Data (ADR 0019, 0020, 02/12) : le Product a pu tester le vrai produit en ligne le 03/12.
- **Celle que je regrette** : avoir compensé le manque d'accord par la vitesse, en adaptant le code à chaque livraison. Sur le moment, avancer semblait plus utile que discuter ; une réunion de départ nous aurait évité plusieurs reprises.

## La prochaine fois

1. Avant tout contrat, un modèle de données écrit dans un ADR et validé par la Data, le Product et la Tech.
2. Avant d'intégrer un écran, une revue à trois qui liste les données qu'il affiche et leur source dans le contrat.
3. Un point de 15 minutes chaque matin entre les trois équipes ; tout changement de contrat ou de design y est annoncé avant d'être livré.
