import { Hono } from 'hono';
import type { Env } from '../index.js';

export const runsRoutes = new Hono<{ Bindings: Env }>();

// Get run by ID
runsRoutes.get('/:id', async (c) => {
  const id = c.req.param('id');
  const orchestratorUrl = c.env.ORCHESTRATOR_URL;

  try {
    const res = await fetch(`${orchestratorUrl}/runs/${id}`);
    const data = await res.json();
    return c.json(data, res.status as 200);
  } catch {
    // Fallback to D1
    try {
      const row = await c.env.DB.prepare(
        'SELECT * FROM runs WHERE id = ?',
      )
        .bind(id)
        .first();
      if (!row) return c.json({ error: 'Run not found' }, 404);
      return c.json(row);
    } catch {
      return c.json({ error: 'Orchestrator unavailable and D1 not configured' }, 503);
    }
  }
});

// Get run logs
runsRoutes.get('/:id/logs', async (c) => {
  const id = c.req.param('id');
  const orchestratorUrl = c.env.ORCHESTRATOR_URL;
  const url = new URL(c.req.url);

  try {
    const res = await fetch(
      `${orchestratorUrl}/runs/${id}/logs${url.search}`,
    );
    const data = await res.json();
    return c.json(data, res.status as 200);
  } catch {
    // Fallback to D1
    try {
      const since = c.req.query('since');
      let query = 'SELECT * FROM run_logs WHERE run_id = ?';
      const params: string[] = [id];

      if (since) {
        query += ' AND timestamp > ?';
        params.push(since);
      }

      query += ' ORDER BY timestamp ASC';

      const stmt = c.env.DB.prepare(query);
      const rows = await stmt.bind(...params).all();
      return c.json(rows.results ?? []);
    } catch {
      return c.json({ error: 'Orchestrator unavailable and D1 not configured' }, 503);
    }
  }
});
