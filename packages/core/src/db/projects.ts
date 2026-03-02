import type Database from 'better-sqlite3';
import type { Project, CreateProjectInput } from '@minion/shared';
import { generateId } from '@minion/shared';

export class ProjectRepository {
  constructor(private db: Database.Database) {}

  create(input: CreateProjectInput): Project {
    const id = generateId('proj');
    const now = new Date().toISOString();

    this.db.prepare(`
      INSERT INTO projects (id, name, repo_path, default_branch, lint_command, test_command, build_command, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.name,
      input.repoPath,
      input.defaultBranch ?? 'main',
      input.lintCommand ?? null,
      input.testCommand ?? null,
      input.buildCommand ?? null,
      now,
      now,
    );

    return this.getById(id)!;
  }

  getById(id: string): Project | null {
    const row = this.db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as ProjectRow | undefined;
    return row ? toProject(row) : null;
  }

  getByRepoPath(repoPath: string): Project | null {
    const row = this.db.prepare('SELECT * FROM projects WHERE repo_path = ?').get(repoPath) as ProjectRow | undefined;
    return row ? toProject(row) : null;
  }

  list(): Project[] {
    const rows = this.db.prepare('SELECT * FROM projects ORDER BY created_at DESC').all() as ProjectRow[];
    return rows.map(toProject);
  }

  remove(id: string): boolean {
    const result = this.db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    return result.changes > 0;
  }

  update(id: string, updates: Partial<CreateProjectInput>): Project | null {
    const fields: string[] = [];
    const values: unknown[] = [];

    if (updates.name !== undefined) { fields.push('name = ?'); values.push(updates.name); }
    if (updates.repoPath !== undefined) { fields.push('repo_path = ?'); values.push(updates.repoPath); }
    if (updates.defaultBranch !== undefined) { fields.push('default_branch = ?'); values.push(updates.defaultBranch); }
    if (updates.lintCommand !== undefined) { fields.push('lint_command = ?'); values.push(updates.lintCommand); }
    if (updates.testCommand !== undefined) { fields.push('test_command = ?'); values.push(updates.testCommand); }
    if (updates.buildCommand !== undefined) { fields.push('build_command = ?'); values.push(updates.buildCommand); }

    if (fields.length === 0) return this.getById(id);

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);

    this.db.prepare(`UPDATE projects SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    return this.getById(id);
  }
}

interface ProjectRow {
  id: string;
  name: string;
  repo_path: string;
  default_branch: string;
  lint_command: string | null;
  test_command: string | null;
  build_command: string | null;
  created_at: string;
  updated_at: string;
}

function toProject(row: ProjectRow): Project {
  return {
    id: row.id,
    name: row.name,
    repoPath: row.repo_path,
    defaultBranch: row.default_branch,
    lintCommand: row.lint_command,
    testCommand: row.test_command,
    buildCommand: row.build_command,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
