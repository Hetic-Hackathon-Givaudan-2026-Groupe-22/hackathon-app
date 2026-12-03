# Sillage · Hackathon Givaudan 2026, groupe 22

**En ligne : [https://sillage-yzfq.onrender.com](https://sillage-yzfq.onrender.com)** (hébergement gratuit : après 15 min sans visite, le serveur se réveille en une minute environ).

Sillage aide une analyste Consumer Insights à distinguer un buzz passager d'une tendance durable. Cinq agents confrontent les preuves (recherches, lancements, prix des matières) ; Sillage propose un verdict sourcé, que l'analyste valide ou corrige.

> **Ce qui est simulé, en ligne** : le service Data ne tourne pas en production (pas de GPU gratuit). Les analyses des 30 tendances du catalogue (pistache, matcha, dalgona, yuzu, ube, birria, mochi, kombucha…) sont les **réponses pré-calculées par les modèles de la Data** (M1 à M5), servies depuis un cache et signalées « Réponse pré-calculée » ; le catalogue, les courbes Google Trends et les cours FRED sont réels. Pour 12 tendances, les écrans affichent les chiffres réels du contrat maquette v0.4.0 (`ia/maquette/`, données au 31/10/2026) : recherches sur 1, 3 et 6 mois, pics détectés, prévision à 1, 3 et 6 mois, cours FRED et règle de décision ; les autres gardent « À venir ». Un rejeu sur 6 ou 12 mois n'est pas précalculé : il est simulé. Une tendance hors de ce cache (fleur d'oranger) reçoit une analyse simulée, signalée « Analyse simulée ». Les envois d'alerte et l'envoi du plan aux pôles sont simulés. Les notes, matières et données internes de Givaudan sont « à venir » (ADR 0019).
>
> **En local** : l'API appelle le service Data de l'équipe Data (modèles M1 à M5, contrat `ia/openapi.yaml` v0.3.2, réponses d'exemple dans `ia/exemples/`) quand `DATA_URL` est renseignée (ADR 0017). Sans lui, ou s'il ne répond pas, elle reprend la dernière analyse reçue, puis simule l'analyse (ADR 0005) ; une analyse simulée est signalée à l'écran.
>
> Pour brancher le service : `DATA_URL=https://….ngrok-free.app docker compose up`, ou `DATA_URL=…` dans `api/.env` (jamais commitée).

## Lancer la démo

Prérequis : Docker.

```bash
docker compose up
```

- Front : http://localhost:5173
- API : http://localhost:3000/api/health

Au démarrage, l'API joue les migrations et les données de démonstration (31 tendances : les 30 du contrat Data et la fleur d'oranger, à venir). Parcours : Tendances → Pistache → **Lancer l'analyse** → tour de table, lecture détaillée, verdict → **Valider** ou **Modifier**.

Les ports se changent avec `API_PORT` et `WEB_PORT` (par exemple `WEB_PORT=8080 docker compose up`).

## Développer

Prérequis : Docker et VS Code avec l'extension **Dev Containers**.

1. Cloner le dépôt et l'ouvrir dans VS Code, puis **Dev Containers: Reopen in Container**. Le conteneur lance `npm ci` et crée `api/.env`.
2. Dans le terminal du conteneur :

```bash
npm run db:migrate -w api
npm run db:seed -w api
npm run dev
```

## Stack

| Partie | Techno                                    | Dossier        |
| ------ | ----------------------------------------- | -------------- |
| API    | NestJS 12, Drizzle ORM, Zod, TypeScript   | `api/`         |
| Front  | Next.js 16, Tailwind CSS, daisyUI         | `web/`         |
| Base   | PostgreSQL 17, migrations Drizzle         | `api/drizzle/` |
| Data   | Service Sillage (Python), contrat OpenAPI | `ia/`          |

Les choix sont expliqués dans `docs/adr/`.

## API

| Méthode | Route                                    | Story         |
| ------- | ---------------------------------------- | ------------- |
| GET     | `/api/tendances?q=`                      | US-09, US-10  |
| GET     | `/api/tendances/:slug`                   | US-13         |
| POST    | `/api/analyses` `{ tendance }`           | US-14         |
| GET     | `/api/analyses/:id`                      | US-15 à US-24 |
| POST    | `/api/analyses/:id/verdict/validation`   | US-25         |
| POST    | `/api/analyses/:id/verdict/modification` | US-26         |

## Scripts

| Commande                    | Effet                                                     |
| --------------------------- | --------------------------------------------------------- |
| `npm run dev`               | API (port 3000) et front (port 5173)                      |
| `npm test`                  | Tests unitaires (API, front) et fonctionnels (API + base) |
| `npm run lint`              | ESLint                                                    |
| `npm run format:check`      | Vérifie le formatage Prettier                             |
| `npm run build`             | Compile l'API et le front                                 |
| `npm run db:migrate -w api` | Applique les migrations                                   |
| `npm run db:seed -w api`    | Réinsère les données de démonstration                     |

## Contribuer

- Un ticket par travail, une branche `feature/…` depuis `develop`, une pull request vers `develop` avec `Closes #N`, fusionnée en **Squash and merge**.
- La CI (`qualite`) joue lint, formatage, build, migrations et tests sur PostgreSQL 17.
- Husky lance `lint-staged` avant chaque commit.
