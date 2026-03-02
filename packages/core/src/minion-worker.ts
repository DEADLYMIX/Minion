import { EventEmitter } from 'eventemitter3';
import type { Task, Project, Run, RunPhase, DiffStats, RunEvent } from '@minion/shared';
import { ClaudeSession } from './claude-session.js';
import { createWorktree, removeWorktree, getDiffStats, hasChanges } from './git-worktree.js';
import { createPr } from './pr-creator.js';
import { buildSystemPrompt, buildTaskPrompt } from './prompt-builder.js';
import { RunRepository } from './db/runs.js';
import { TaskRepository } from './db/tasks.js';

export interface MinionWorkerEvents {
  phase: (event: RunEvent) => void;
  log: (event: RunEvent) => void;
  complete: (event: RunEvent) => void;
  error: (event: RunEvent) => void;
}

export class MinionWorker extends EventEmitter<MinionWorkerEvents> {
  private claudeSession: ClaudeSession | null = null;
  private cancelled = false;

  constructor(
    private runRepo: RunRepository,
    private taskRepo: TaskRepository,
  ) {
    super();
  }

  async execute(task: Task, project: Project, run: Run): Promise<void> {
    let worktreePath: string | null = null;

    try {
      // Phase: worktree setup
      this.updatePhase(run, task, 'worktree_setup', 'Setting up git worktree...');

      const worktree = await createWorktree(
        project.repoPath,
        run.branchName!,
        task.baseBranch,
      );
      worktreePath = worktree.path;
      this.runRepo.updateWorktreePath(run.id, worktreePath);

      if (this.cancelled) return;

      // Phase: coding (Claude does context gathering + coding)
      this.updatePhase(run, task, 'coding', 'Claude is working on the task...');

      this.claudeSession = new ClaudeSession();

      this.claudeSession.on('tool_use', ({ tool, input }) => {
        this.addLog(run, task, 'info', `Tool: ${tool}`, 'coding', { tool, input });
      });

      this.claudeSession.on('message', (msg) => {
        if (msg.type === 'assistant' && msg.message) {
          this.addLog(run, task, 'info', msg.message, 'coding');
        }
      });

      const systemPrompt = buildSystemPrompt(project);
      const taskPrompt = buildTaskPrompt(task);

      const { costUsd } = await this.claudeSession.run({
        prompt: taskPrompt,
        cwd: worktreePath,
        systemPrompt,
      });

      this.addLog(run, task, 'info', `Claude session complete. Cost: $${costUsd.toFixed(4)}`, 'coding', { costUsd });

      if (this.cancelled) return;

      // Check if there are actual changes
      const changed = await hasChanges(worktreePath);
      if (!changed) {
        this.addLog(run, task, 'warn', 'No changes were made by Claude', 'coding');
        this.runRepo.updateStatus(run.id, 'failure');
        this.runRepo.setError(run.id, 'No changes were made');
        this.taskRepo.updateStatus(task.id, 'failure');
        this.emitEvent(run, task, 'failed', 'failure', null, undefined, 'No changes were made');
        return;
      }

      // Phase: PR creation
      this.updatePhase(run, task, 'pr_creation', 'Creating pull request...');

      const diffStats = await getDiffStats(worktreePath, task.baseBranch);
      this.runRepo.updateDiffStats(run.id, diffStats);

      const pr = await createPr({
        worktreePath,
        branchName: run.branchName!,
        baseBranch: task.baseBranch,
        title: task.title,
        body: this.buildPrBody(task, diffStats, costUsd),
      });

      this.addLog(run, task, 'info', `PR created: ${pr.url}`, 'pr_creation', { prUrl: pr.url });

      // Success
      this.runRepo.updateStatus(run.id, 'success');
      this.taskRepo.updateStatus(task.id, 'success', { prUrl: pr.url });

      this.emitEvent(run, task, 'completed', 'success', null, diffStats, undefined, pr.url);

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      this.runRepo.setError(run.id, errorMessage);
      this.taskRepo.updateStatus(task.id, 'failure');
      this.addLog(run, task, 'error', `Worker failed: ${errorMessage}`, null);
      this.emitEvent(run, task, 'failed', 'failure', null, undefined, errorMessage);
    } finally {
      // Phase: cleanup
      if (worktreePath) {
        try {
          await removeWorktree(project.repoPath, worktreePath, run.branchName!);
        } catch {
          // Cleanup failure is non-fatal
        }
      }
      this.claudeSession = null;
    }
  }

  cancel(): void {
    this.cancelled = true;
    this.claudeSession?.cancel();
  }

  private updatePhase(run: Run, task: Task, phase: RunPhase, message: string): void {
    this.runRepo.updateStatus(run.id, phase === 'pr_creation' ? 'pr_creation' : 'coding', phase);
    this.addLog(run, task, 'info', message, phase);
    this.emitEvent(run, task, 'phase_changed', run.status as any, phase);
  }

  private addLog(
    run: Run,
    task: Task,
    level: 'info' | 'warn' | 'error' | 'debug',
    message: string,
    phase: RunPhase | null,
    metadata?: Record<string, unknown>,
  ): void {
    this.runRepo.addLog(run.id, level, message, phase, metadata);
    this.emitEvent(run, task, 'log', run.status as any, phase, undefined, undefined, undefined, message);
  }

  private emitEvent(
    run: Run,
    task: Task,
    action: RunEvent['action'],
    status: RunEvent['status'],
    phase: RunPhase | null,
    diffStats?: DiffStats,
    errorMessage?: string,
    prUrl?: string,
    message?: string,
  ): void {
    const event: RunEvent = {
      type: 'run',
      runId: run.id,
      taskId: task.id,
      action,
      status,
      phase: phase ?? null,
      diffStats,
      errorMessage,
      prUrl,
      message,
      timestamp: new Date().toISOString(),
    };

    this.emit(action === 'completed' ? 'complete' : action === 'failed' ? 'error' : action === 'phase_changed' ? 'phase' : 'log', event);
  }

  private buildPrBody(task: Task, stats: DiffStats, costUsd: number): string {
    const lines = [
      `## Task`,
      task.description,
      '',
      `## Stats`,
      `- Files changed: ${stats.filesChanged}`,
      `- Insertions: +${stats.insertions}`,
      `- Deletions: -${stats.deletions}`,
      `- Cost: $${costUsd.toFixed(4)}`,
      '',
      `---`,
      `*Created by [Minion](https://github.com) - autonomous coding agent*`,
    ];

    if (task.issueUrl) {
      lines.splice(2, 0, '', `Closes ${task.issueUrl}`);
    }

    return lines.join('\n');
  }
}
