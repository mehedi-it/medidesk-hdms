import fs from 'node:fs';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApp } from './app';
import { createLocalSqliteAdapter } from './db';

const PORT = Number(process.env.PORT || 8787);
const ROOT = process.cwd();
const DB_PATH = path.join(ROOT, 'data', 'hdms.db');

async function bootstrap() {
  const isNewDb = !fs.existsSync(DB_PATH);
  const db = await createLocalSqliteAdapter(DB_PATH);

  if (isNewDb) {
    const migrationSql = fs.readFileSync(path.join(ROOT, 'db', 'migrations', '0001_init.sql'), 'utf8');
    await db.exec(migrationSql);
    console.log('[HDMS] Initialized local SQLite schema:', DB_PATH);
  }

  const app = createApp(() => db);

  if (fs.existsSync(path.join(ROOT, 'dist'))) {
    app.use('/*', serveStatic({ root: './dist' }));
  }

  serve({ fetch: app.fetch, port: PORT }, () => {
    console.log(`[HDMS] Local API server running on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('[HDMS] Failed to start server:', err);
  process.exit(1);
});

