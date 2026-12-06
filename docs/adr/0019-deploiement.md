# 0019. Déployer une image sur Render et la base chez Neon

- Statut : acceptée
- Date : 2026-12-02
- Décideurs : Kuami (tech-lead)

## Contexte

Le jury attend un lien public, en ligne du 3 au 31 décembre, sans nos machines. Les contraintes sont les suivantes :

- 0 €, sans carte bancaire.
- Un projet conteneurisé : API NestJS, front Next.js qui est un serveur (ADR 0001), et PostgreSQL 17 (ADR 0002).
- Aucun secret dans l'image : `DATABASE_URL` contient un mot de passe.
- L'IA tourne sur la machine de la Data derrière ngrok (ADR 0017), sans GPU gratuit.
- Les données sont synthétiques ou publiques.

## Critères

Éliminatoires : un coût au-delà de 0 €, des données qui expirent avant le 31/12.

| Critère (poids)         | 1. Render + Neon | 2. Vercel + Render + Neon |
| ----------------------- | ---------------- | ------------------------- |
| Pas d'expiration (3)    | 3                | 3                         |
| Effort, démo demain (3) | 3                | 2                         |
| Réveil rapide (2)       | 1                | 2                         |
| Comptes et services (1) | 3                | 1                         |
| Données dans l'UE (1)   | 3                | 3                         |
| **Total**               | **26**           | **23**                    |

## Options

Offres relevées le 02/12/2026 sur [render.com/docs/free](https://render.com/docs/free) et [neon.com/pricing](https://neon.com/pricing). Render offre 512 Mo et 0,1 CPU ; le service se met en veille après 15 min et se réveille en une minute environ. Neon offre 1 Go et 100 h de calcul par mois, sans carte.

1. Une image sur Render (API et front), la base chez Neon : un lien, un déploiement, pas de CORS.
2. Le front sur Vercel, l'API sur Render, la base chez Neon : le front reste éveillé, mais il y a trois comptes et deux déploiements.
3. Tout sur Render : éliminée, car la base gratuite expire après 30 jours.
4. Une machine virtuelle avec `docker compose` : éliminée, car elle demande une carte bancaire et nous laisse TLS et les mises à jour à gérer.

## Décision

Nous choisissons l'option 1 : le front et l'API dans une image sur Render (Francfort), la base chez Neon, en région européenne. Elle tient en un service et un déploiement à la veille de la démo, sans carte ni expiration. Le réveil d'une minute est accepté.

## Stratégie de déploiement

- **Déclenchement** : `render.yaml`. Render construit le `Dockerfile` à chaque push sur `main`, alimenté par une PR depuis `develop`, CI verte.
- **Image** : deux étapes (Node 24, Debian trixie), `npm ci --omit=dev`, `USER node`, le port lu dans `PORT`. `.dockerignore` écarte `.env` et `node_modules`.
- **Secrets** : `DATABASE_URL` se saisit dans la console Render, jamais dans le dépôt ni dans l'image. C'est vérifié par `docker history` et `find / -name .env`.
- **Base** : au démarrage, les migrations drizzle-orm (ADR 0006), puis le seed s'il n'y a pas encore de données (`--si-vide`). TLS par `sslmode=require`.
- **IA** : le cache des réponses pré-calculées de la Data ([ADR 0020](0020-cache-reponses-data.md)).
- **Vérification** : `/api/health`, puis le parcours de démo en navigation privée.
- **Retour arrière** : redéployer la version précédente depuis la console Render.

## Conséquences

- Positives : un lien, 0 €, aucun secret dans le dépôt ni dans l'image.
- Négatives, à accepter : une minute de réveil après 15 min sans visite ; deux serveurs Node dans 512 Mo (155 Mo mesurés) ; Neon fournit PostgreSQL 18, compatible avec nos migrations.
- À revoir si : la mémoire dépasse 512 Mo, ou si Render ou Neon changent leur offre avant le 31/12.
