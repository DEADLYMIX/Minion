import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { tasksRoutes } from './routes/tasks.js';
import { runsRoutes } from './routes/runs.js';
import { projectsRoutes } from './routes/projects.js';
import { webhooksRoutes } from './routes/webhooks.js';

export interface Env {
  DB: D1Database;
  ORCHESTRATOR_URL: string;
}

const app = new Hono<{ Bindings: Env }>();

// Global middleware
app.use('*', cors());

// Health check
app.get('/api/health', (c) => c.json({ status: 'ok' }));

// Mount route groups
app.route('/api/tasks', tasksRoutes);
app.route('/api/runs', runsRoutes);
app.route('/api/projects', projectsRoutes);
app.route('/api/webhooks', webhooksRoutes);

// Fallback -- serve static assets for SPA (Pages handles this, but just in case)
app.notFound((c) => c.json({ error: 'Not found' }, 404));

export default app;
