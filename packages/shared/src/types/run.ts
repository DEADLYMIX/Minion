export type RunStatus =
  | 'initializing'
  | 'context_gathering'
  | 'coding'
  | 'linting'
  | 'testing'
  | 'pr_creation'
  | 'success'
  | 'failure'
  | 'cancelled';

export type RunPhase =
  | 'worktree_setup'
  | 'context_gathering'
  | 'coding'
  | 'linting'
  | 'testing'
  | 'pr_creation'
  | 'cleanup';

export interface Run {
  id: string;
  taskId: string;
  status: RunStatus;
  phase: RunPhase | null;
  worktreePath: string | null;
  branchName: string | null;
  diffStats: DiffStats | null;
  errorMessage: string | null;
  startedAt: string;
  completedAt: string | null;
}

export interface DiffStats {
  filesChanged: number;
  insertions: number;
  deletions: number;
}

export interface RunLog {
  id: string;
  runId: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'debug';
  phase: RunPhase | null;
  message: string;
  metadata: Record<string, unknown> | null;
}
