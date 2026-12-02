#!/bin/sh
# Démarrage en production (ADR 0019) : migrations, seed si la base est vide,
# l'API en interne sur le port 3000, puis le front sur le port de l'hébergeur.
set -e
cd /app/api
node scripts/migrate.ts
node scripts/seed.ts --si-vide
PORT=3000 node dist/main.js &
cd /app/web
exec node ../node_modules/next/dist/bin/next start -p "${PORT:-8080}" -H 0.0.0.0
