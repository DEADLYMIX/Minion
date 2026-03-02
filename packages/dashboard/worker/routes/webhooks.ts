import { Hono } from 'hono';
import type { Env } from '../index.js';

export const webhooksRoutes = new Hono<{ Bindings: Env }>();

// Receive events pushed from the local orchestrator's WebhookRelay
webhooksRoutes.post('/event', async (c) => {
  const event = await c.req.json();

  // Store event in D1 for persistence / cloud-native mode
  try {
    await c.env.DB.prepare(
      `INSERT INTO events (id, type, task_id, run_id, action, status, phase, message, timestamp, payload)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        crypto.randomUUID(),
        event.type ?? null,
        event.taskId ?? null,
        event.runId ?? null,
        event.action ?? null,
        event.status ?? null,
        event.phase ?? null,
        event.message ?? null,
        event.timestamp ?? new Date().toISOString(),
        JSON.stringify(event),
      )
      .run();
  } catch {
    // D1 may not be set up yet; log but don't fail
    console.warn('Failed to persist event to D1');
  }

  // Sync relevant data to D1 based on event type
  if (event.type === 'task' && event.action === 'status_changed') {
    try {
      await c.env.DB.prepare(
        'UPDATE tasks SET status = ?, updated_at = ? WHERE id = ?',
      )
        .bind(event.status, event.timestamp, event.taskId)
        .run();
    } catch {
      // Ignore D1 errors
    }
  }

  if (event.type === 'run' && event.action === 'log') {
    try {
      await c.env.DB.prepare(
        `INSERT INTO run_logs (id, run_id, timestamp, level, phase, message, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(
          crypto.randomUUID(),
          event.runId,
          event.timestamp,
          'info',
          event.phase ?? null,
          event.message ?? '',
          null,
        )
        .run();
    } catch {
      // Ignore D1 errors
    }
  }

  return c.json({ ok: true });
});
