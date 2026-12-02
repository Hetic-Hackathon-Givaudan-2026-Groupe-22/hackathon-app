// Migrations en production (ADR 0019) : drizzle-kit est un outil de dev, absent
// de l'image ; le migrateur de drizzle-orm joue les mêmes fichiers de drizzle/
import { join } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';

try {
  process.loadEnvFile();
} catch {
  // Pas de .env : la configuration vient de l'hébergeur
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
await migrate(drizzle(pool), {
  migrationsFolder: join(import.meta.dirname, '../drizzle'),
});
console.log('Migrations jouées');
await pool.end();
