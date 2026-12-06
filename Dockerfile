# Image de production de Sillage (ADR 0019) : l'API NestJS et le front Next.js
# dans une seule image, servie par Render. Même Node et même Debian que le dev
# container (ADR 0000). Aucun secret : la configuration vient de l'hébergeur.

# 1. Construction : toutes les dépendances, puis le build de l'API et du front
FROM node:24-trixie AS construction
WORKDIR /app
COPY package.json package-lock.json ./
COPY api/package.json api/
COPY web/package.json web/
RUN npm ci
COPY . .
# Le front relaie /api vers l'API de la même image ; l'adresse est figée au build
ENV API_URL=http://127.0.0.1:3000 \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build -w api && npm run build -w web

# 2. Exécution : dépendances de production seulement, sans les sources TypeScript du front
FROM node:24-trixie-slim AS execution
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=8080
COPY package.json package-lock.json ./
COPY api/package.json api/
COPY web/package.json web/
# Sans scripts d'installation : husky (prepare) est un outil de dev
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
# API : le code compilé, les migrations, le seed et sa source (schéma, mots de
# passe, compte de démonstration)
COPY --from=construction /app/api/dist api/dist
COPY --from=construction /app/api/drizzle api/drizzle
COPY --from=construction /app/api/scripts api/scripts
COPY --from=construction /app/api/src/db api/src/db
COPY --from=construction /app/api/src/auth/mot-de-passe.ts /app/api/src/auth/compte-demo.ts api/src/auth/
# Réponses de la Data livrées avec le contrat : le seed en remplit le cache
COPY --from=construction /app/ia/exemples ia/exemples
COPY --from=construction /app/ia/maquette ia/maquette
# Front : le build Next.js, ses fichiers publics, ses traductions et sa configuration
COPY --from=construction /app/web/.next web/.next
COPY --from=construction /app/web/public web/public
COPY --from=construction /app/web/messages web/messages
COPY --from=construction /app/web/next.config.ts web/
COPY --from=construction /app/web/i18n web/i18n
COPY scripts/demarrer-prod.sh scripts/
USER node
EXPOSE 8080
CMD ["sh", "scripts/demarrer-prod.sh"]
