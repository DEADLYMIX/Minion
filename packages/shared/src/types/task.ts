export type TaskStatus =
  | 'pending'
  | 'queued'
  | 'running'
  | 'success'
  | 'failure'
  | 'cancelled';

export type TaskPriority = 'low' | 'normal' | 'high' | 'urgent';

export interface Task {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  baseBranch: string;
  targetBranch: string | null;
  issueUrl: string | null;
  prUrl: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  source: 'cli' | 'web' | 'discord' | 'api';
}

export interface CreateTaskInput {
  projectId: string;
  title: string;
  description: string;
  baseBranch?: string;
  priority?: TaskPriority;
  issueUrl?: string;
  source?: Task['source'];
}
