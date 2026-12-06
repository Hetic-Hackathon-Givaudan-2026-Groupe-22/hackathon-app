# Rétrospective : l'IA

- Équipe : G22, Sillage (Givaudan AI Innovation Challenge, thème 3)
- Auteurs : Kuami (tech-lead)

## Ce que j'ai appris

L'IA de Sillage n'est pas un LLM qui répond : ce sont cinq modèles spécialisés (M1 à M5). M2 classe une tendance en buzz ou durable, et le verdict vient de lui, « jamais du LLM » (CHANGELOG v0.3.2, 02/12). La Data a testé un LLM pour expliquer les résultats (#135, 30/11), puis l'a remplacé par des textes à gabarits dont les chiffres sont vérifiés automatiquement. Les limites sont dites dans les réponses elles-mêmes : score « non calibré », pays sans signal.

## Ce que j'ai construit pour la Data/IA, ou avec elle

- **Le contrat** `ia/openapi.yaml` : chaque réponse du service est validée côté API (ADR 0003, 0017).
- **La chaîne de repli** : service Data, analyse précalculée, dernière copie, puis simulateur (ADR 0017, 01/12).
- **Le cache de production** : les vraies réponses des modèles, servies sans GPU et signalées à l'écran (ADR 0020, 02/12).

## Mes nouvelles compétences en IA

Servir une IA sans la faire tourner, grâce au pré-calcul. Traiter la sortie d'un modèle comme une entrée non fiable : la valider, prévoir un repli, afficher sa provenance. Cadrer un assistant de code par écrit, dans `AGENTS.md`.

## L'IA dans de futurs projets

L'IA vaut son coût quand sa sortie est vérifiable : un score évalué sur des cas connus, une explication dont on contrôle les chiffres. Elle ne le vaut pas quand elle décide seule : comme la Data, je ne laisserais pas un LLM rendre le verdict d'un outil de décision. Et je commencerais par un modèle de données convenu avec la Data, avant le contrat.

## L'IA pour coder

**Mes outils** : Claude Code, cadré par `AGENTS.md` (écrit le 10/11, #37, tenu à jour à chaque ADR) et `CLAUDE.md` qui y renvoie. `web/AGENTS.md` l'oblige à lire la documentation de Next.js 16 avant d'écrire du front.

- **Ce qui a marché** : le contrat v0.3.2 (30 tendances) est arrivé le 02/12 et a été intégré le jour même (#216). L'assistant suivait les règles écrites : validation de chaque entrée, ADR avant de changer de composant.
- **Ce qui a échoué** : 6 tendances livrées sans famille ont vidé la Constellation (#218). La vue attendait une famille non vide, et aucun test ne couvrait une famille `null`. Le cas n'a été vu qu'en ligne, puis corrigé (#219).

## Les risques à surveiller, en tech-lead

| Risque                                  | Vu sur ce projet                                       | Ce que je mettrais en place                                               |
| --------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------- |
| Des cas que les tests ne voient pas     | #218 : une donnée `null` non prévue                    | Tester avec toutes les réponses réelles de la Data, pas un exemple choisi |
| Des connaissances périmées              | Next.js 16 diffère de ce que l'assistant connaît       | La documentation de la version installée, citée dans `AGENTS.md`          |
| Des secrets dans un prompt ou un commit | L'adresse ngrok de la Data, à garder hors du dépôt     | Gitleaks et la protection au push (ADR 0018)                              |
| Une dépendance inventée                 | Aucune vue ici, mais `npm audit` ne la détecterait pas | Toute nouvelle dépendance justifiée dans un ADR                           |
