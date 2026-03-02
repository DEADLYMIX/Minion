import type {
  Task,
  CreateTaskInput,
  Run,
  RunLog,
  Project,
  CreateProjectInput,
} from '@minion/shared';

const API_BASE = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

// ---------- Tasks ----------

export function listTasks(filters?: {
  projectId?: string;
  status?: string;
}): Promise<Task[]> {
  const params = new URLSearchParams();
  if (filters?.projectId) params.set('projectId', filters.projectId);
  if (filters?.status) params.set('status', filters.status);
  const qs = params.toString();
  return request<Task[]>(`/tasks${qs ? `?${qs}` : ''}`);
}

export function getTask(id: string): Promise<Task> {
  return request<Task>(`/tasks/${id}`);
}

export function createTask(
  input: CreateTaskInput,
): Promise<{ task: Task; run: Run }> {
  return request<{ task: Task; run: Run }>('/tasks', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function cancelTask(id: string): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>(`/tasks/${id}/cancel`, { method: 'POST' });
}

// ---------- Runs ----------

export function getRun(id: string): Promise<Run> {
  return request<Run>(`/runs/${id}`);
}

export function getRunLogs(id: string, since?: string): Promise<RunLog[]> {
  const params = new URLSearchParams();
  if (since) params.set('since', since);
  const qs = params.toString();
  return request<RunLog[]>(`/runs/${id}/logs${qs ? `?${qs}` : ''}`);
}

// ---------- Projects ----------

export function listProjects(): Promise<Project[]> {
  return request<Project[]>('/projects');
}

export function getProject(id: string): Promise<Project> {
  return request<Project>(`/projects/${id}`);
}

export function createProject(input: CreateProjectInput): Promise<Project> {
  return request<Project>('/projects', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function removeProject(id: string): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>(`/projects/${id}`, { method: 'DELETE' });
}

// ---------- Status ----------

export interface OrchestratorStatus {
  pool: {
    active: number;
    queued: number;
    maxConcurrent: number;
  };
  projects: number;
}

export function getOrchestratorStatus(): Promise<OrchestratorStatus> {
  return request<OrchestratorStatus>('/status');
}

export function getHealth(): Promise<{ status: string; uptime: number }> {
  return request<{ status: string; uptime: number }>('/health');
}
