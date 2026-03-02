import { ORCHESTRATOR_URL } from '@minion/shared';

const BASE = ORCHESTRATOR_URL;

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((body as any).error ?? `HTTP ${res.status}`);
  }

  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string; uptime: number }>('/health'),
  status: () => request<{ pool: { active: number; queued: number; maxConcurrent: number }; projects: number }>('/status'),

  listProjects: () => request<any[]>('/projects'),
  createProject: (input: any) => request<any>('/projects', { method: 'POST', body: JSON.stringify(input) }),
  removeProject: (id: string) => request<{ ok: boolean }>(`/projects/${id}`, { method: 'DELETE' }),

  listTasks: (filters?: { projectId?: string; status?: string }) => {
    const params = new URLSearchParams();
    if (filters?.projectId) params.set('projectId', filters.projectId);
    if (filters?.status) params.set('status', filters.status);
    const qs = params.toString();
    return request<any[]>(`/tasks${qs ? `?${qs}` : ''}`);
  },
  createTask: (input: any) => request<{ task: any; run: any }>('/tasks', { method: 'POST', body: JSON.stringify(input) }),
  cancelTask: (id: string) => request<{ ok: boolean }>(`/tasks/${id}/cancel`, { method: 'POST' }),

  getRun: (id: string) => request<any>(`/runs/${id}`),
  getRunLogs: (id: string, since?: string) => {
    const qs = since ? `?since=${encodeURIComponent(since)}` : '';
    return request<any[]>(`/runs/${id}/logs${qs}`);
  },
};
