import { Hono } from 'hono';
import type { Env } from '../index.js';

export const tasksRoutes = new Hono<{ Bindings: Env }>();

// List tasks -- proxy to local orchestrator or read from D1
tasksRoutes.get('/', async (c) => {
  const orchestratorUrl = c.env.ORCHESTRATOR_URL;
  const url = new URL(c.req.url);

  try {
    const res = await fetch(
      `${orchestratorUrl}/tasks${url.search}`,
    );
    const data = await res.json();
    return c.json(data, res.status as 200);
  } catch {
    // Fallback to D1 if orchestrator is unreachable
    try {
      const rows = await c.env.DB.prepare(
        'SELECT * FROM tasks ORDER BY created_at DESC',
      ).all();
      return c.json(rows.results ?? []);
    } catch {
      return c.json({ error: 'Orchestrator unavailable and D1 not configured' }, 503);
    }
  }
});

// Get single task
tasksRoutes.get('/:id', async (c) => {
  const id = c.req.param('id');
  const orchestratorUrl = c.env.ORCHESTRATOR_URL;

  try {
    const res = await fetch(`${orchestratorUrl}/tasks/${id}`);
    const data = await res.json();
    return c.json(data, res.status as 200);
  } catch {
    return c.json({ error: 'Orchestrator unavailable' }, 503);
  }
});

// Create task
tasksRoutes.post('/', async (c) => {
  const orchestratorUrl = c.env.ORCHESTRATOR_URL;
  const body = await c.req.json();

  try {
    const res = await fetch(`${orchestratorUrl}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    return c.json(data, res.status as 200);
  } catch {
    return c.json({ error: 'Orchestrator unavailable' }, 503);
  }
});

// Cancel task
tasksRoutes.post('/:id/cancel', async (c) => {
  const id = c.req.param('id');
  const orchestratorUrl = c.env.ORCHESTRATOR_URL;

  try {
    const res = await fetch(`${orchestratorUrl}/tasks/${id}/cancel`, {
      method: 'POST',
    });
    const data = await res.json();
    return c.json(data, res.status as 200);
  } catch {
    return c.json({ error: 'Orchestrator unavailable' }, 503);
  }
});
