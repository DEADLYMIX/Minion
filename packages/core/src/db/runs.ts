import type Database from 'better-sqlite3';
import type { Run, RunStatus, RunPhase, RunLog, DiffStats } from '@minion/shared';
import { generateId } from '@minion/shared';

export class RunRepository {
  constructor(private db: Database.Database) {}

  create(taskId: string, branchName: string): Run {
    const id = generateId('run');
    const now = new Date().toISOString();

    this.db.prepare(`
      INSERT INTO runs (id, task_id, status, branch_name, started_at)
      VALUES (?, ?, 'initializing', ?, ?)
    `).run(id, taskId, branchName, now);

    return this.getById(id)!;
  }

  getById(id: string): Run | null {
    const row = this.db.prepare('SELECT * FROM runs WHERE id = ?').get(id) as RunRow | undefined;
    return row ? toRun(row) : null;
  }

  getByTaskId(taskId: string): Run[] {
    const rows = this.db.prepare('SELECT * FROM runs WHERE task_id = ? ORDER BY started_at DESC').all(taskId) as RunRow[];
    return rows.map(toRun);
  }

  updateStatus(id: string, status: RunStatus, phase?: RunPhase | null): void {
    const fields = ['status = ?'];
    const values: unknown[] = [status];

    if (phase !== undefined) {
      fields.push('phase = ?');
      values.push(phase);
    }

    if (['success', 'failure', 'cancelled'].includes(status)) {
      fields.push('completed_at = ?');
      values.push(new Date().toISOString());
    }

    values.push(id);
    this.db.prepare(`UPDATE runs SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  }

  updateWorktreePath(id: string, worktreePath: string): void {
    this.db.prepare('UPDATE runs SET worktree_path = ? WHERE id = ?').run(worktreePath, id);
  }

  updateDiffStats(id: string, stats: DiffStats): void {
    this.db.prepare('UPDATE runs SET diff_stats_json = ? WHERE id = ?').run(JSON.stringify(stats), id);
  }

  setError(id: string, message: string): void {
    this.db.prepare('UPDATE runs SET error_message = ?, status = ?, completed_at = ? WHERE id = ?')
      .run(message, 'failure', new Date().toISOString(), id);
  }

  addLog(runId: string, level: RunLog['level'], message: string, phase?: RunPhase | null, metadata?: Record<string, unknown>): RunLog {
    const id = generateId('log');
    const now = new Date().toISOString();

    this.db.prepare(`
      INSERT INTO run_logs (id, run_id, timestamp, level, phase, message, metadata_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, runId, now, level, phase ?? null, message, metadata ? JSON.stringify(metadata) : null);

    return { id, runId, timestamp: now, level, phase: phase ?? null, message, metadata: metadata ?? null };
  }

  getLogs(runId: string, since?: string): RunLog[] {
    let sql = 'SELECT * FROM run_logs WHERE run_id = ?';
    const params: unknown[] = [runId];

    if (since) {
      sql += ' AND timestamp > ?';
      params.push(since);
    }

    sql += ' ORDER BY timestamp ASC';
    const rows = this.db.prepare(sql).all(...params) as RunLogRow[];
    return rows.map(toRunLog);
  }

  getActive(): Run[] {
    const rows = this.db.prepare(
      "SELECT * FROM runs WHERE status NOT IN ('success', 'failure', 'cancelled') ORDER BY started_at ASC"
    ).all() as RunRow[];
    return rows.map(toRun);
  }
}

interface RunRow {
  id: string;
  task_id: string;
  status: string;
  phase: string | null;
  worktree_path: string | null;
  branch_name: string | null;
  diff_stats_json: string | null;
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
}

interface RunLogRow {
  id: string;
  run_id: string;
  timestamp: string;
  level: string;
  phase: string | null;
  message: string;
  metadata_json: string | null;
}

function toRun(row: RunRow): Run {
  return {
    id: row.id,
    taskId: row.task_id,
    status: row.status as Run['status'],
    phase: row.phase as Run['phase'],
    worktreePath: row.worktree_path,
    branchName: row.branch_name,
    diffStats: row.diff_stats_json ? JSON.parse(row.diff_stats_json) : null,
    errorMessage: row.error_message,
    startedAt: row.started_at,
    completedAt: row.completed_at,
  };
}

function toRunLog(row: RunLogRow): RunLog {
  return {
    id: row.id,
    runId: row.run_id,
    timestamp: row.timestamp,
    level: row.level as RunLog['level'],
    phase: row.phase as RunLog['phase'],
    message: row.message,
    metadata: row.metadata_json ? JSON.parse(row.metadata_json) : null,
  };
}
