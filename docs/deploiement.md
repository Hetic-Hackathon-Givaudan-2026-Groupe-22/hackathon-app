# Mettre Sillage en ligne

Render (une image, API et front) et Neon (PostgreSQL), 0 € et sans carte bancaire (ADR 0019). Comptez 20 minutes. Les comptes et les secrets se créent à la main, dans les consoles ; rien ne se commite.

## 1. La base : Neon

1. Créez un compte sur [neon.com](https://neon.com), puis un projet `sillage` : PostgreSQL 17, région **Europe (Frankfurt)** si elle est proposée.
2. Copiez l'adresse de connexion (« Connection string »), sous la forme `postgresql://…@….neon.tech/neondb?sslmode=require`. C'est un secret : ne la collez ni dans le dépôt ni dans un ticket.

La base est vide : l'application joue les migrations et le seed à son premier démarrage.

## 2. Le service : Render

1. Créez un compte sur [render.com](https://render.com) avec GitHub, et autorisez l'organisation du dépôt.
2. **New → Blueprint**, choisissez le dépôt `hackathon-app` : Render lit `render.yaml` (service `sillage`, branche `main`, offre gratuite, Francfort).
3. Saisissez `DATABASE_URL` : l'adresse Neon de l'étape 1. Laissez `DATA_URL` vide, sauf si la Data vous donne l'adresse de son tunnel.
4. Lancez le déploiement. La première construction prend quelques minutes.

Render redéploie à chaque push sur `main` : fusionnez `develop` dans `main` par une pull request, CI verte.

## 3. Vérifier : le test du jury

| Essai                                                 | Attendu                                                                                 |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `https://<service>.onrender.com/api/health`           | `"status":"ok"`                                                                         |
| Le lien, en navigation privée, sur un téléphone en 4G | L'ouverture s'affiche ; connexion avec le compte de démonstration du seed               |
| Sillages → Lancer l'analyse de la pistache            | Débat des 5 agents, « Réponse pré-calculée · service Data »                             |
| Fleur d'oranger                                       | « Analyse impossible pour cette tendance », message de la Data                          |
| Après une heure sans visite                           | Réveil en une minute environ                                                            |
| Les journaux de Render                                | « Migrations jouées », puis « Base déjà semée : caches rafraîchis, données conservées » |

Ensuite : le lien en tête du `README.md` et dans la feuille des groupes, en `https://`.

**Avant la démo** : ouvrez le lien dix minutes avant de passer, pour réveiller le service. **Jusqu'au 31/12** : ouvrez-le chaque semaine.

## Retour arrière

Console Render → service `sillage` → **Events** → redéployer la version précédente.
