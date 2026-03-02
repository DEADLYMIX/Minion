import type { TaskStatus, RunStatus } from '@minion/shared';

type Status = TaskStatus | RunStatus;

const statusStyles: Record<string, string> = {
  pending: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
  queued: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  running: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  success: 'bg-green-500/20 text-green-400 border-green-500/30',
  failure: 'bg-red-500/20 text-red-400 border-red-500/30',
  cancelled: 'bg-zinc-500/20 text-zinc-400 border-zinc-500/30',
  // Run-specific statuses
  initializing: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  context_gathering: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  coding: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  linting: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  testing: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  pr_creation: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
};

const statusLabels: Record<string, string> = {
  pending: 'Pending',
  queued: 'Queued',
  running: 'Running',
  success: 'Success',
  failure: 'Failed',
  cancelled: 'Cancelled',
  initializing: 'Initializing',
  context_gathering: 'Gathering Context',
  coding: 'Coding',
  linting: 'Linting',
  testing: 'Testing',
  pr_creation: 'Creating PR',
};

interface StatusBadgeProps {
  status: Status;
  className?: string;
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const style = statusStyles[status] ?? statusStyles.pending;
  const label = statusLabels[status] ?? status;

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${style} ${className}`}
    >
      {label}
    </span>
  );
}
