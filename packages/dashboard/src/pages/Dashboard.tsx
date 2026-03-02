import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  CheckCircle,
  XCircle,
  Clock,
  Zap,
  ListTodo,
} from 'lucide-react';
import { listTasks, getOrchestratorStatus } from '../lib/api.js';
import { StatusBadge } from '../components/StatusBadge.js';
import type { Task } from '@minion/shared';

function StatCard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-400">{label}</p>
          <p className="mt-1 text-2xl font-semibold">{value}</p>
        </div>
        <div className={`rounded-lg p-2.5 ${color}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

function computeStats(tasks: Task[]) {
  const total = tasks.length;
  const running = tasks.filter(
    (t) => t.status === 'running' || t.status === 'queued',
  ).length;
  const succeeded = tasks.filter((t) => t.status === 'success').length;
  const failed = tasks.filter((t) => t.status === 'failure').length;
  const completed = succeeded + failed;
  const successRate =
    completed > 0 ? Math.round((succeeded / completed) * 100) : 0;

  return { total, running, succeeded, failed, successRate };
}

export function Dashboard() {
  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => listTasks(),
    refetchInterval: 5_000,
  });

  const { data: status } = useQuery({
    queryKey: ['status'],
    queryFn: getOrchestratorStatus,
    refetchInterval: 5_000,
  });

  const stats = computeStats(tasks);
  const recentTasks = tasks.slice(0, 8);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-400">
          Overview of your Minion activity
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active Minions"
          value={status?.pool.active ?? 0}
          icon={Zap}
          color="bg-blue-500/10 text-blue-400"
        />
        <StatCard
          label="Total Tasks"
          value={stats.total}
          icon={ListTodo}
          color="bg-slate-500/10 text-slate-400"
        />
        <StatCard
          label="Succeeded"
          value={stats.succeeded}
          icon={CheckCircle}
          color="bg-green-500/10 text-green-400"
        />
        <StatCard
          label="Success Rate"
          value={`${stats.successRate}%`}
          icon={Activity}
          color="bg-yellow-500/10 text-yellow-400"
        />
      </div>

      {/* Pool info */}
      {status && (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h2 className="text-sm font-medium text-slate-400">Worker Pool</h2>
          <div className="mt-3 flex items-center gap-6 text-sm">
            <div>
              <span className="text-slate-500">Active: </span>
              <span className="font-medium text-blue-400">
                {status.pool.active}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Queued: </span>
              <span className="font-medium text-yellow-400">
                {status.pool.queued}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Max Concurrent: </span>
              <span className="font-medium text-slate-300">
                {status.pool.maxConcurrent}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Recent tasks */}
      <div className="rounded-xl border border-slate-800 bg-slate-900">
        <div className="border-b border-slate-800 px-5 py-4">
          <h2 className="font-medium">Recent Tasks</h2>
        </div>
        {recentTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-500">
            <Clock className="mb-2 h-8 w-8" />
            <p className="text-sm">No tasks yet</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-800">
            {recentTasks.map((task) => (
              <li key={task.id} className="flex items-center gap-4 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{task.title}</p>
                  <p className="truncate text-xs text-slate-500">
                    {task.id}
                  </p>
                </div>
                <StatusBadge status={task.status} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
