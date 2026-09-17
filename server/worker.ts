import { createApp } from './app';
import type { DbAdapter } from './db';

export interface Env {
  DB: DbAdapter;
  ASSETS?: { fetch: (req: Request) => Promise<Response> };
}

const app = createApp((c) => {
  const ctx = c as { env: Env };
  return ctx.env.DB;
});

// Fallback for non-API client routes to serve static assets / SPA
app.all('*', async (c) => {
  const ctx = c as unknown as { env: Env };
  if (ctx.env?.ASSETS) {
    return ctx.env.ASSETS.fetch(c.req.raw);
  }
  return c.text('Not found', 404);
});

export default app;
