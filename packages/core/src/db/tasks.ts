import type Database from 'better-sqlite3';
import type { Task, TaskStatus, CreateTaskInput } from '@minion/shared';
import { generateId, generateBranchName } from '@minion/shared';

export class TaskRepository {
  constructor(private db: Database.Database) {}

  create(input: CreateTaskInput): Task {
    const id = generateId('task');
    const now = new Date().toISOString();
    const targetBranch = generateBranchName(input.title);

    this.db.prepare(`
      INSERT INTO tasks (id, project_id, title, description, status, priority, base_branch, target_branch, issue_url, source, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.projectId,
      input.title,
      input.description,
      input.priority ?? 'normal',
      input.baseBranch ?? 'main',
      targetBranch,
      input.issueUrl ?? null,
      input.source ?? 'cli',
      now,
      now,
    );

    return this.getById(id)!;
  }

  getById(id: string): Task | null {
    const row = this.db.prepare('SELECT * FROM tasks WHERE id = ?').get(id) as TaskRow | undefined;
    return row ? toTask(row) : null;
  }

  list(filters?: { projectId?: string; status?: TaskStatus }): Task[] {
    let sql = 'SELECT * FROM tasks WHERE 1=1';
    const params: unknown[] = [];

    if (filters?.projectId) {
      sql += ' AND project_id = ?';
      params.push(filters.projectId);
    }
    if (filters?.status) {
      sql += ' AND status = ?';
      params.push(filters.status);
    }

    sql += ' ORDER BY created_at DESC';
    const rows = this.db.prepare(sql).all(...params) as TaskRow[];
    return rows.map(toTask);
  }

  updateStatus(id: string, status: TaskStatus, extras?: { prUrl?: string }): Task | null {
    const now = new Date().toISOString();
    const completedAt = ['success', 'failure', 'cancelled'].includes(status) ? now : null;

    const fields = ['status = ?', 'updated_at = ?'];
    const values: unknown[] = [status, now];

    if (completedAt) {
      fields.push('completed_at = ?');
      values.push(completedAt);
    }
    if (extras?.prUrl) {
      fields.push('pr_url = ?');
      values.push(extras.prUrl);
    }

    values.push(id);
    this.db.prepare(`UPDATE tasks SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    return this.getById(id);
  }

  getPending(): Task[] {
    const rows = this.db.prepare(
      "SELECT * FROM tasks WHERE status = 'pending' ORDER BY CASE priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 WHEN 'low' THEN 3 END, created_at ASC"
    ).all() as TaskRow[];
    return rows.map(toTask);
  }
}

interface TaskRow {
  id: string;
  project_id: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  base_branch: string;
  target_branch: string | null;
  issue_url: string | null;
  pr_url: string | null;
  source: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    description: row.description,
    status: row.status as Task['status'],
    priority: row.priority as Task['priority'],
    baseBranch: row.base_branch,
    targetBranch: row.target_branch,
    issueUrl: row.issue_url,
    prUrl: row.pr_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at,
    source: row.source as Task['source'],
  };
}
