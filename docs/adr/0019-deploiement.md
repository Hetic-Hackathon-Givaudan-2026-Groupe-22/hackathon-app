# 0019. Déployer une image sur Render et la base chez Neon, avec le cache des réponses Data

- Statut : acceptée
- Date : 2026-12-02
- Décideurs : Kuami (tech-lead)

## Contexte

Le jury attend un lien public, cliquable, qui répond dès la démo du 3 décembre et jusqu'au 31 décembre, sans nos machines. Les contraintes :

- **0 €**, sans carte bancaire si possible ;
- **un projet conteneurisé** : une API NestJS et un front Next.js qui est un serveur, pas un site statique (ADR 0001), plus PostgreSQL 17 (ADR 0002) ;
- **aucun secret dans l'image** : `DATABASE_URL` contient un mot de passe ;
- **l'IA** : le service Data tourne sur la machine de la Data, derrière un tunnel ngrok (ADR 0017). Aucun GPU gratuit, et une analyse calculée à la demande prend environ 2 minutes ;
- **les données** : synthétiques ou publiques (Google Trends, FRED), aucune donnée personnelle réelle.

## Critères

Éliminatoires : un coût au-delà de 0 € ; des données qui expirent avant le 31 décembre.

| Critère                                           | Poids |
| ------------------------------------------------- | ----- |
| Pas d'expiration avant le 31/12                   | 3     |
| Effort jusqu'au premier déploiement (démo demain) | 3     |
| Réveil rapide après une veille                    | 2     |
| Nombre de comptes et de services à tenir          | 1     |
| Données dans l'Union européenne                   | 1     |

## Options

Offres relevées le 02/12/2026 sur [render.com/docs/free](https://render.com/docs/free) et [neon.com/pricing](https://neon.com/pricing). Render : service web gratuit à 0,1 CPU et 512 Mo, 750 h par mois, veille après 15 min sans visite et réveil en une minute environ. Sa base PostgreSQL gratuite expire 30 jours après sa création. Neon : 1 Go par projet, 100 heures de calcul par mois, sans carte ; pas de mise en pause pour inactivité, la base s'endort après 5 min. Ces deux pages ne disent rien de la prise en charge de Docker par Render ni des régions européennes de Neon : à vérifier à la création des comptes.

1. **Une image sur Render (API et front), base chez Neon.** Un seul lien, un seul déploiement, pas de CORS : le front relaie `/api` vers l'API de la même image.
2. **Front sur Vercel, API sur Render, base chez Neon.** Le front reste éveillé et peut dire « le serveur se réveille ». Trois comptes et deux déploiements.
3. **Tout sur Render, base comprise.** Éliminée : la base gratuite expire avant le 31/12.
4. **Une machine virtuelle avec `docker compose`.** Éliminée : carte bancaire presque toujours exigée, TLS et mises à jour à notre charge.

| Critère (poids)         | 1. Render + Neon | 2. Vercel + Render + Neon |
| ----------------------- | ---------------- | ------------------------- |
| Pas d'expiration (3)    | 3                | 3                         |
| Effort (3)              | 3                | 2                         |
| Réveil (2)              | 1                | 2                         |
| Comptes et services (1) | 3                | 1                         |
| Données dans l'UE (1)   | 3                | 3                         |
| **Total**               | **26**           | **23**                    |

## Décision

Nous déployons une seule image sur Render, avec PostgreSQL chez Neon, parce qu'elle tient en un service et un déploiement à la veille de la démo, et qu'elle ne coûte ni carte ni expiration. Le réveil d'une minute est accepté : nous réveillons le service avant de passer.

## Stratégie de déploiement

- **Déclenchement** : `render.yaml` ; Render construit le `Dockerfile` à chaque push sur `main`. `main` reste ce qui est démontrable : on y fusionne `develop` par une PR, avec la CI verte.
- **Image** : construction en deux étapes (Node 24, Debian trixie, comme le dev container). La seconde n'a que les dépendances de production (`npm ci --omit=dev`), tourne en `USER node` et lit le port dans `PORT`. Le front écoute sur ce port et l'API en interne sur 3000. `.dockerignore` écarte `.env`, `node_modules` et `db/data`.
- **Secrets** : `DATABASE_URL` (et `DATA_URL` si la Data est branchée) se saisissent dans la console de Render, jamais dans le dépôt ni dans l'image. C'est vérifié avec `docker history` et `find / -name .env`.
- **Base** : au démarrage, les migrations sont jouées par le migrateur de drizzle-orm (`scripts/migrate.ts`, ADR 0006). Le seed ne remplit les tendances et le compte de démonstration que si la base est vide (`--si-vide`) : une veille ou un redéploiement n'efface ni les analyses ni les décisions. Les tendances d'une nouvelle version du contrat qui manquent à la base y sont seulement ajoutées. Les caches des réponses Data (catalogue, analyses précalculées, courbes, prévisions, santé), eux, sont rafraîchis à chaque démarrage : une nouvelle version du contrat arrive en production avec le déploiement suivant. La connexion à Neon exige TLS (`sslmode=require`, dans l'adresse fournie par Neon).
- **IA : le cache.** Le seed copie les analyses précalculées par les modèles de la Data (5 au contrat v0.3.0, 30 depuis la v0.3.2, livrées dans `ia/exemples/`), avec le catalogue, les courbes, les prévisions et l'état des sources. Avec `ANALYSE_CACHE=actif` et sans `DATA_URL`, l'API sert ces vraies réponses (provenance « copie ») au lieu du simulateur, et l'écran affiche « Réponse pré-calculée · service Data ». Une tendance hors cache (fleur d'oranger) reçoit une analyse simulée, signalée « Analyse simulée » : sans service, aucun refus de la Data ne peut être reçu. Si la Data branche son tunnel, `DATA_URL` le fait appeler en premier (ADR 0017).
- **Vérification** : `/api/health`, puis le parcours de démo en navigation privée sur un téléphone en 4G, après une heure sans visite.
- **Retour arrière** : redéployer la version précédente depuis la console de Render.

## Conséquences

- Positives : un lien, 0 €, une démo reproductible (le cache répond toujours pareil), aucun secret dans le dépôt ni dans l'image.
- Constaté au déploiement (02/12/2026) : Neon fournit PostgreSQL 18, compatible avec nos migrations écrites pour 17 (ADR 0002) ; service en ligne sur https://sillage-yzfq.onrender.com.
- Négatives, à accepter : une minute de réveil après 15 min sans visite ; une image d'environ 1 Go, construite par Render ; deux serveurs Node dans 512 Mo (155 Mo mesurés à l'essai) ; les analyses hors cache ne sont pas calculées en production.
- À revoir si : la mémoire dépasse 512 Mo, si Render ou Neon changent leurs offres gratuites avant le 31/12, ou si la Data héberge son service en ligne.
