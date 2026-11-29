import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { DbAdapter } from './db';
import { authRoutes } from './routes/auth';
import { dashboardRoutes } from './routes/dashboard';
import { patientsRoutes } from './routes/patients';
import { billingRoutes } from './routes/billing';
import { doctorsRoutes } from './routes/doctors';
import { labRoutes } from './routes/lab';
import { commissionsRoutes } from './routes/commissions';
import { pharmacyRoutes } from './routes/pharmacy';
import { accountsRoutes } from './routes/accounts';
import { syncRoutes } from './routes/sync';

export type AppEnv = {
  Variables: {
    db: DbAdapter;
  };
};

export function createApp(getDb: (c: unknown) => DbAdapter) {
  const app = new Hono<AppEnv>();

  app.use('/api/*', cors());
  app.use('/api/*', async (c, next) => {
    c.set('db', getDb(c));
    await next();
  });

  app.get('/api/health', async (c) => {
    const db = c.get('db');
    const row = await db.prepare('SELECT COUNT(*) AS patients FROM patients').first<{ patients: number }>();
    return c.json({
      ok: true,
      app: 'Hospital & Diagnostic Management Software — Mehedi IT Solution',
      patientsSeeded: row?.patients ?? 0,
      timestamp: new Date().toISOString(),
    });
  });

  app.route('/api/auth', authRoutes);
  app.route('/api/dashboard', dashboardRoutes);
  app.route('/api/patients', patientsRoutes);
  app.route('/api/invoices', billingRoutes);
  app.route('/api/doctors', doctorsRoutes);
  app.route('/api/lab', labRoutes);
  app.route('/api/commissions', commissionsRoutes);
  app.route('/api/pharmacy', pharmacyRoutes);
  app.route('/api/accounts', accountsRoutes);
  app.route('/api/sync', syncRoutes);

  return app;
}
