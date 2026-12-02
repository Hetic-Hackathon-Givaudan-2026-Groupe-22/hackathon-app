# 0018. Ajouter l'audit des dépendances, la détection de secrets, CodeQL et Dependabot aux contrôles qualité

- Statut : acceptée
- Date : 2026-12-02
- Décideurs : Kuami (tech-lead)

## Contexte

La chaîne qualité du kit (ESLint, Prettier, hook `pre-commit`, job `qualite` exigé par le ruleset de `main` et `develop`) vérifie la forme et le fonctionnement du code, pas sa sécurité. Or l'API appelle désormais le service Data par un tunnel ngrok (ADR 0017) : une URL ou une clé commitée serait publique, le dépôt l'étant. Au 02/12/2026, `npm audit` ne trouve aucune faille dans les dépendances de production, mais 20 dans les outils de développement, dont une critique. Le scan de secrets de GitHub et Dependabot sont désactivés. Le dépôt public donne accès gratuitement à CodeQL, au scan de secrets et à Dependabot.

## Options

1. Contrôles dans la CI et services de GitHub : job `audit` (`npm audit` sur les dépendances de production), job `secrets` (Gitleaks sur tout l'historique), workflow CodeQL, Dependabot, scan de secrets et protection au push. Aucune dépendance npm ajoutée. La CI dure un peu plus longtemps, et une faille d'un outil de développement ne bloque pas.
2. Des outils dans le hook `pre-commit` (secretlint, eslint-plugin-security) : retour immédiat sur le poste. Des dépendances de plus, et un hook se contourne (`--no-verify`, commit hors du conteneur) : la CI devrait de toute façon revérifier.
3. Un service externe (Snyk, SonarCloud) : tableaux de bord riches. Un compte et un jeton à gérer, pour un hackathon de trois semaines.

## Décision

Nous choisissons l'option 1, parce qu'elle bloque la fusion au même endroit que `qualite`, sans dépendance ni compte de plus, et que la protection au push arrête un secret avant même la PR.

- `audit` échoue si une dépendance de production a une faille élevée ou critique. Les outils de développement ne bloquent pas : Dependabot en propose les mises à jour chaque semaine. Les failles corrigibles sans rupture ont été corrigées (`npm audit fix`). Restent deux failles élevées (`tmp`, `undici`), qui viennent de `@nestjs/mau` et ne se corrigent qu'en changeant de version majeure.
- `secrets` lance Gitleaks sur tout l'historique de la branche. Un faux positif est ignoré nommément dans `.gitleaksignore`, avec sa raison.
- `codeql` analyse le TypeScript avec les requêtes `security-extended`.
- `audit`, `secrets` et `codeql` sont exigés par le ruleset, comme `qualite`.

## Conséquences

- Positives : une faille connue, un secret ou une injection détectée bloquent la PR ; un secret poussé est refusé par GitHub.
- Négatives, à accepter : quelques minutes de CI en plus ; des PR Dependabot à relire chaque semaine ; un faux positif de Gitleaks à justifier dans `.gitleaksignore`.
- À revoir si : le dépôt devient privé (CodeQL et le scan de secrets deviennent payants), ou si les PR Dependabot prennent plus de temps qu'elles n'en font gagner.
