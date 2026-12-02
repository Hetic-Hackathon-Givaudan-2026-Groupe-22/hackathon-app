# Contrat Sillage – v0.3.2 (2 décembre 2026)

**Demande Tech : au moins 30 tendances.** Le contrat couvre maintenant **30 tendances** sur toutes les routes
(analyse, fiche, courbe, prévision), plus l'entrée « fleur d'oranger » (`disponible: false`) qui montre le cas sans données.

## Ce qui change

- `GET /sillage/tendances` : le catalogue contient les 30 tendances (exemple complet dans le YAML et dans `exemples/tendances.json`).
- `exemples/` : 4 réponses par tendance (`<slug>_analyse.json`, `_fiche`, `_courbe`, `_prevision`), soit 120 fichiers, plus le catalogue, health et le rejeu pistache (123 fichiers).
- Le YAML garde 5 exemples détaillés par route (pistache, matcha, dalgona, yuzu, ube) pour rester lisible.
- Aucun schéma modifié : les réponses v0.3.1 restent valides. Seule précision : le statut `eteint` utilise un seuil de 10 % du pic (au lieu de 5 %).

## Les 25 nouvelles tendances

acai-bowl, baked-feta-pasta, birria, butter-board, chamoy-pickle, charcoal-ice-cream, cloud-bread, cold-brew, chocolat-dubai,
espresso-martini, freakshake, gochujang, grimace-shake, hot-honey, kombucha, mochi, natures-cereal, lait-avoine, pancake-cereal,
pink-sauce, poke-bowl, rainbow-bagel, raindrop-cake, unicorn-frappuccino, whipped-lemonade.

## Données et limites (signalées dans `manquants`)

- Sources : séries Google Trends 2019-2026 des 5 pays, M2 V4.3 (score d'orientation non calibré), M3 v0.3, chronologie M4 v0.1.
- `famille` : proposée par la Data pour les 25 nouvelles, à valider par Product ; `null` pour les plats salés hors des 4 familles (6 cas).
- `origine`, `destinations`, `dureeMois` : `null` / vide pour rainbow-bagel, raindrop-cake et unicorn-frappuccino (pas de chronologie M4).
- Plusieurs tendances n'ont de signal que dans 1 à 4 pays : les pays sans signal sont listés dans `manquants`.
- Textes du débat : gabarits remplis avec les faits calculés, contrôle automatique des nombres (0 erreur). Le verdict vient de M2 V4.3, jamais du LLM.
- M3 : encore la version v0.3 (dernière valeur). Le M3 final (CNN V1, persistance V3.1) sera intégré après validation Data.

## Contrôles

- 123 fichiers d'exemples et tous les exemples du YAML validés contre les schémas du YAML (jsonschema, formats vérifiés) : 0 erreur.
- Les réponses des 5 tendances déjà livrées sont identiques à la v0.3.1, hors `versionContrat`, `genereLe` et deux libellés : la raison de `prochainsMarches` (prévision) et le `pourquoi` de dalgona (« dans les pays où le sujet a été recherché » au lieu de « dans les 5 pays »).
