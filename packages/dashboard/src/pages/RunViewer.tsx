import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  GitBranch,
  ExternalLink,
  FileCode,
  Plus,
  Minus,
  Clock,
  CheckCircle,
  XCircle,
  Loader2,
  Terminal,
} from 'lucide-react';
import { getRun, getRunLogs, getTask } from '../lib/api.js';
import { StatusBadge } from '../components/StatusBadge.js';
import type { RunPhase, RunLog } from '@minion/shared';

const PHASE_ORDER: RunPhase[] = [
  'worktree_setup',
  'context_gathering',
  'coding',
  'linting',
  'testing',
  'pr_creation',
  'cleanup',
];

const PHASE_LABELS: Record<RunPhase, string> = {
  worktree_setup: 'Worktree Setup',
  context_gathering: 'Context Gathering',
  coding: 'Coding',
  linting: 'Linting',
  testing: 'Testing',
  pr_creation: 'PR Creation',
  cleanup: 'Cleanup',
};

function isActiveStatus(status: string): boolean {
  return !['success', 'failure', 'cancelled'].includes(status);
}

function PhaseTimeline({ currentPhase, status }: { currentPhase: RunPhase | null; status: string }) {
  const currentIndex = currentPhase ? PHASE_ORDER.indexOf(currentPhase) : -1;
  const isComplete = status === 'success';
  const isFailed = status === 'failure';

  return (
    <div className="space-y-1">
      {PHASE_ORDER.map((phase, i) => {
        let state: 'done' | 'active' | 'upcoming' | 'failed' = 'upcoming';
        if (isComplete) {
          state = 'done';
        } else if (isFailed && i === currentIndex) {
          state = 'failed';
        } else if (i < currentIndex) {
          state = 'done';
        } else if (i === currentIndex) {
          state = 'active';
        }

        return (
          <div key={phase} className="flex items-center gap-3">
            <div className="flex h-6 w-6 items-center justify-center">
              {state === 'done' && (
                <CheckCircle className="h-4 w-4 text-green-400" />
              )}
              {state === 'active' && (
                <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
              )}
              {state === 'failed' && (
                <XCircle className="h-4 w-4 text-red-400" />
              )}
              {state === 'upcoming' && (
                <Clock className="h-4 w-4 text-slate-600" />
              )}
            </div>
            <span
              className={`text-sm ${
                state === 'active'
                  ? 'font-medium text-blue-400'
                  : state === 'done'
                    ? 'text-slate-300'
                    : state === 'failed'
                      ? 'font-medium text-red-400'
                      : 'text-slate-600'
              }`}
            >
              {PHASE_LABELS[phase]}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function LogLine({ log }: { log: RunLog }) {
  const levelColor: Record<string, string> = {
    info: 'text-slate-300',
    warn: 'text-yellow-400',
    error: 'text-red-400',
    debug: 'text-slate-500',
  };

  return (
    <div className="flex gap-3 font-mono text-xs leading-relaxed">
      <span className="shrink-0 text-slate-600">
        {new Date(log.timestamp).toLocaleTimeString()}
      </span>
      <span className={`shrink-0 uppercase ${levelColor[log.level] ?? 'text-slate-400'}`}>
        [{log.level}]
      </span>
      {log.phase && (
        <span className="shrink-0 text-slate-500">[{log.phase}]</span>
      )}
      <span className={levelColor[log.level] ?? 'text-slate-300'}>
        {log.message}
      </span>
    </div>
  );
}

export function RunViewer() {
  const { runId } = useParams<{ runId: string }>();

  const { data: run, isLoading: runLoading } = useQuery({
    queryKey: ['run', runId],
    queryFn: () => getRun(runId!),
    enabled: !!runId,
    refetchInterval: (query) => {
      const data = query.state.data;
      return data && isActiveStatus(data.status) ? 2_000 : false;
    },
  });

  const { data: task } = useQuery({
    queryKey: ['task', run?.taskId],
    queryFn: () => getTask(run!.taskId),
    enabled: !!run?.taskId,
  });

  const { data: logs = [] } = useQuery({
    queryKey: ['runLogs', runId],
    queryFn: () => getRunLogs(runId!),
    enabled: !!runId,
    refetchInterval: (query) => {
      return run && isActiveStatus(run.status) ? 2_000 : false;
    },
  });

  if (runLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
      </div>
    );
  }

  if (!run) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-500">
        <XCircle className="mb-2 h-8 w-8" />
        <p>Run not found</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">
            Run {run.id.slice(0, 8)}
          </h1>
          {task && (
            <p className="mt-1 text-sm text-slate-400">{task.title}</p>
          )}
        </div>
        <StatusBadge status={run.status} className="text-sm" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left column: Timeline + Info */}
        <div className="space-y-6">
          {/* Phase timeline */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <h2 className="mb-4 text-sm font-medium text-slate-400">
              Phase Timeline
            </h2>
            <PhaseTimeline
              currentPhase={run.phase}
              status={run.status}
            />
          </div>

          {/* Run info */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <h2 className="mb-4 text-sm font-medium text-slate-400">
              Details
            </h2>
            <dl className="space-y-3 text-sm">
              {run.branchName && (
                <div className="flex items-center gap-2">
                  <GitBranch className="h-4 w-4 text-slate-500" />
                  <dt className="text-slate-500">Branch:</dt>
                  <dd className="font-mono text-slate-300">
                    {run.branchName}
                  </dd>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-slate-500" />
                <dt className="text-slate-500">Started:</dt>
                <dd className="text-slate-300">
                  {new Date(run.startedAt).toLocaleString()}
                </dd>
              </div>
              {run.completedAt && (
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-slate-500" />
                  <dt className="text-slate-500">Completed:</dt>
                  <dd className="text-slate-300">
                    {new Date(run.completedAt).toLocaleString()}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Diff stats */}
          {run.diffStats && (
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
              <h2 className="mb-4 text-sm font-medium text-slate-400">
                Diff Stats
              </h2>
              <div className="flex items-center gap-6 text-sm">
                <div className="flex items-center gap-1.5">
                  <FileCode className="h-4 w-4 text-slate-500" />
                  <span className="text-slate-300">
                    {run.diffStats.filesChanged} files
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Plus className="h-4 w-4 text-green-400" />
                  <span className="text-green-400">
                    {run.diffStats.insertions}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Minus className="h-4 w-4 text-red-400" />
                  <span className="text-red-400">
                    {run.diffStats.deletions}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* PR link */}
          {task?.prUrl && (
            <a
              href={task.prUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-xl border border-green-500/30 bg-green-500/10 px-5 py-3 text-sm font-medium text-green-400 transition-colors hover:bg-green-500/20"
            >
              <ExternalLink className="h-4 w-4" />
              View Pull Request
            </a>
          )}

          {/* Error */}
          {run.errorMessage && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-5">
              <h2 className="mb-2 text-sm font-medium text-red-400">
                Error
              </h2>
              <p className="text-sm text-red-300">{run.errorMessage}</p>
            </div>
          )}
        </div>

        {/* Right column: Logs */}
        <div className="lg:col-span-2">
          <div className="rounded-xl border border-slate-800 bg-slate-900">
            <div className="flex items-center gap-2 border-b border-slate-800 px-5 py-3">
              <Terminal className="h-4 w-4 text-slate-400" />
              <h2 className="text-sm font-medium">Logs</h2>
              {run && isActiveStatus(run.status) && (
                <span className="ml-auto flex items-center gap-1.5 text-xs text-blue-400">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-blue-400" />
                  Live
                </span>
              )}
            </div>
            <div className="max-h-[600px] overflow-y-auto p-4">
              {logs.length === 0 ? (
                <p className="text-center text-sm text-slate-600">
                  Waiting for logs...
                </p>
              ) : (
                <div className="space-y-1">
                  {logs.map((log) => (
                    <LogLine key={log.id} log={log} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
