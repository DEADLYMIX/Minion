import { Hono } from 'hono';
import type { Env } from '../index.js';

export const projectsRoutes = new Hono<{ Bindings: Env }>();

// List projects
projectsRoutes.get('/', async (c) => {
  const orchestratorUrl = c.env.ORCHESTRATOR_URL;

  try {
    const res = await fetch(`${orchestratorUrl}/projects`);
    const data = await res.json();
    return c.json(data, res.status as 200);
  } catch {
    try {
      const rows = await c.env.DB.prepare(
        'SELECT * FROM projects ORDER BY created_at DESC',
      ).all();
      return c.json(rows.results ?? []);
    } catch {
      return c.json({ error: 'Orchestrator unavailable and D1 not configured' }, 503);
    }
  }
});

// Get single project
projectsRoutes.get('/:id', async (c) => {
  const id = c.req.param('id');
  const orchestratorUrl = c.env.ORCHESTRATOR_URL;

  try {
    const res = await fetch(`${orchestratorUrl}/projects/${id}`);
    const data = await res.json();
    return c.json(data, res.status as 200);
  } catch {
    return c.json({ error: 'Orchestrator unavailable' }, 503);
  }
});

// Create project
projectsRoutes.post('/', async (c) => {
  const orchestratorUrl = c.env.ORCHESTRATOR_URL;
  const body = await c.req.json();

  try {
    const res = await fetch(`${orchestratorUrl}/projects`, {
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

// Delete project
projectsRoutes.delete('/:id', async (c) => {
  const id = c.req.param('id');
  const orchestratorUrl = c.env.ORCHESTRATOR_URL;

  try {
    const res = await fetch(`${orchestratorUrl}/projects/${id}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    return c.json(data, res.status as 200);
  } catch {
    return c.json({ error: 'Orchestrator unavailable' }, 503);
  }
});
