import { EventEmitter } from 'eventemitter3';
import type { Task, Project, RunEvent } from '@minion/shared';
import { MAX_CONCURRENT_WORKERS } from '@minion/shared';
import { MinionWorker } from './minion-worker.js';
import { RunRepository } from './db/runs.js';
import { TaskRepository } from './db/tasks.js';
import { ProjectRepository } from './db/projects.js';

interface QueuedTask {
  task: Task;
  project: Project;
}

export interface WorkerPoolEvents {
  event: (event: RunEvent) => void;
  drain: () => void;
}

export class WorkerPool extends EventEmitter<WorkerPoolEvents> {
  private active = new Map<string, MinionWorker>();
  private queue: QueuedTask[] = [];

  constructor(
    private runRepo: RunRepository,
    private taskRepo: TaskRepository,
    private projectRepo: ProjectRepository,
    private maxConcurrent: number = MAX_CONCURRENT_WORKERS,
  ) {
    super();
  }

  dispatch(task: Task, project: Project): string {
    const run = this.runRepo.create(task.id, task.targetBranch!);
    this.taskRepo.updateStatus(task.id, 'queued');

    if (this.active.size < this.maxConcurrent) {
      this.startWorker(task, project, run.id);
    } else {
      this.queue.push({ task, project });
    }

    return run.id;
  }

  cancel(taskId: string): boolean {
    // Check active workers
    const worker = this.active.get(taskId);
    if (worker) {
      worker.cancel();
      this.active.delete(taskId);
      this.taskRepo.updateStatus(taskId, 'cancelled');
      this.dequeue();
      return true;
    }

    // Check queue
    const idx = this.queue.findIndex(q => q.task.id === taskId);
    if (idx >= 0) {
      this.queue.splice(idx, 1);
      this.taskRepo.updateStatus(taskId, 'cancelled');
      return true;
    }

    return false;
  }

  get activeCount(): number {
    return this.active.size;
  }

  get queuedCount(): number {
    return this.queue.length;
  }

  get status() {
    return {
      active: this.active.size,
      queued: this.queue.length,
      maxConcurrent: this.maxConcurrent,
    };
  }

  private startWorker(task: Task, project: Project, runId: string): void {
    const run = this.runRepo.getById(runId)!;
    const worker = new MinionWorker(this.runRepo, this.taskRepo);

    this.taskRepo.updateStatus(task.id, 'running');

    const forwardEvent = (event: RunEvent) => this.emit('event', event);
    worker.on('phase', forwardEvent);
    worker.on('log', forwardEvent);
    worker.on('complete', forwardEvent);
    worker.on('error', forwardEvent);

    this.active.set(task.id, worker);

    worker.execute(task, project, run).finally(() => {
      this.active.delete(task.id);
      this.dequeue();
    });
  }

  private dequeue(): void {
    if (this.queue.length === 0) {
      if (this.active.size === 0) {
        this.emit('drain');
      }
      return;
    }

    while (this.active.size < this.maxConcurrent && this.queue.length > 0) {
      const next = this.queue.shift()!;
      const runs = this.runRepo.getByTaskId(next.task.id);
      if (runs.length > 0) {
        this.startWorker(next.task, next.project, runs[0].id);
      }
    }
  }
}
