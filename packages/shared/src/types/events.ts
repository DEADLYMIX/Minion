import type { TaskStatus } from './task.js';
import type { RunStatus, RunPhase, DiffStats } from './run.js';

export type MinionEvent = TaskEvent | RunEvent;

export interface TaskEvent {
  type: 'task';
  taskId: string;
  action: 'created' | 'status_changed' | 'cancelled';
  status: TaskStatus;
  timestamp: string;
}

export interface RunEvent {
  type: 'run';
  runId: string;
  taskId: string;
  action: 'started' | 'phase_changed' | 'log' | 'completed' | 'failed';
  status: RunStatus;
  phase: RunPhase | null;
  message?: string;
  diffStats?: DiffStats;
  prUrl?: string;
  errorMessage?: string;
  timestamp: string;
}
