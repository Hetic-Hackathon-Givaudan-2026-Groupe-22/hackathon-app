# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Project rules, launch steps and decisions live in AGENTS.md (they apply in full); sub-project notes in `api/AGENTS.md` (NestJS 12, ESM, Vitest) and `web/AGENTS.md` (Next.js 16: read `node_modules/next/dist/docs/` before writing front code).

@AGENTS.md

## Commands

npm workspaces (`api`, `web`), run from the repo root, inside the dev container.

- `npm run dev`: API (port 3000, `nest start --watch`) and front (port 5173) together.
- `npm run lint`, `npm run format:check`, `npm run build`, `npm test`: the CI `qualite` checks. `npm test` runs api unit tests, api e2e tests, then web tests.
- Security checks, also required (ADR 0018): `audit` (`npm audit --omit=dev --audit-level=high`), `secrets` (Gitleaks over the whole history; false positives go in `.gitleaksignore` with a reason), `codeql` (`.github/workflows/codeql.yml`). Dependabot opens weekly update PRs to `develop`.
- API unit tests: `npm test -w api` (`**/*.spec.ts`, Vitest). One file: `npx vitest run src/analyses/courbe.spec.ts` from `api/`, or add `-t "<test name>"`.
- API e2e tests: `npm run test:e2e -w api` (`**/*.e2e-spec.ts` in `api/test/`). They hit the real database (`api/.env` in dev) and run one file at a time.
- Web tests: `npm test -w web`; one file: `npx vitest run lib/verdict.spec.ts` from `web/`.
- Database: `npm run db:generate -w api` (migration from `schema.ts`), `npm run db:migrate -w api`, `npm run db:seed -w api`. In production (image, ADR 0019): `db:migrate:prod` (drizzle-orm migrator, no drizzle-kit) and `db:seed:prod` (seeds trends and the demo account only into an empty database, refreshes the Data caches every time).
- Production: `docker build -t sillage-prod .` builds one image (API on internal port 3000, Next.js on `PORT`), started by `scripts/demarrer-prod.sh`; Render deploys it from `main` (`render.yaml`); guide in `docs/deploiement.md`.
- The API is linted with `oxlint --type-aware`, the rest with ESLint; lint-staged + husky run on commit.

## Architecture

- `api/src/`: NestJS modules by domain: `tendances/`, `analyses/`, `auth/` (sessions by cookie, `session.guard.ts`, ADR 0012), `compte/`, `plan/`, `health/`. `configure-app.ts` sets the `/api` prefix and is shared by `main.ts` and the e2e tests. Drizzle schema in `db/schema.ts`, migrations in `api/drizzle/`.
- Analyses: `analyses.service.ts` depends on the `AnalyseProvider` interface, implemented by `AnalyseSillage` (ADR 0017). It calls the Data service set by `DATA_URL` (contract `ia/openapi.yaml` v0.3.2, full example answers for 30 trends in `ia/exemples/`, responses checked by Zod in `contrat-sillage.ts`), then falls back to its precalculated analysis, the last copy kept in `copies_sillage`, and finally `AnalyseSimulee` (`mode: "dummy"`). Without `DATA_URL`, the simulator runs, unless `ANALYSE_CACHE=actif` (production) serves the cached Data answers first. `POST /api/analyses` creates the analysis `en_attente` and fills it in the background; a refusal from the service (400, 404, 422) sets it to `echec`. Progress is followed by polling (ADR 0007), not push.
- Trends: `GET /api/tendances` and the trend sheet return the Data contract format (`TendanceResume`, `TendanceFiche`) plus `suivie`. `TendancesService` re-reads the Data catalogue at most once a minute and keeps a copy in `catalogue_sillage`; the seed writes a first copy from the Data examples (`ia/exemples/`) and adds the contract's trends missing from the base, so the demo works without the service. `api/test/fixtures/contrat-v0.3/` only keeps the error examples.
- Curves, forecast and Data health: `GET /api/tendances/:slug/courbe`, `/prevision` and `GET /api/donnees/sante` relay the Data service through `DonneesSillageService` (`donnees/`), keep each answer in `copies_donnees` (seeded from the contract examples), serve the copy when the service is down (no new call for 30 s), and answer 503 without either. `GET /api/analyses/courbes` is still the simulated replay curve, until the design views use the real one.
- Real screen figures: `GET /api/maquette/tendances` and `/:slug` relay the Data contract maquette v0.4.0 (`ia/maquette/`, 12 trends: searches 1/3/6 months, peaks, forecast, FRED prices, decision rule) through `DonneesSillageService` with the same copy fallback (seeded from the file); the blind-test `reponseAttendue` is never sent to the front. The front reads it with `useMaquette()` (`web/lib/use-maquette.ts`, logic in `web/lib/maquette.ts`).
- `web/`: Next.js App Router under `app/[locale]/` (next-intl, `fr`/`en`, `proxy.ts` handles the locale). Pure, tested logic in `web/lib/`; all API calls go through `web/lib/api.ts` to `/api/…`, which Next.js forwards to `API_URL`.
- `docs/adr/`: decision records 0000–0019; check before changing stack or adding a dependency.
