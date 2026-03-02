import express from 'express';
import type { Server } from 'node:http';
import { EventEmitter } from 'eventemitter3';
import type { CreateTaskInput, CreateProjectInput, RunEvent } from '@minion/shared';
import { ORCHESTRATOR_PORT } from '@minion/shared';
import { getDb } from './db/index.js';
import { ProjectRepository } from './db/projects.js';
import { TaskRepository } from './db/tasks.js';
import { RunRepository } from './db/runs.js';
import { WorkerPool } from './worker-pool.js';
import { loadConfig } from './config.js';

export interface OrchestratorEvents {
  event: (event: RunEvent) => void;
}

export class Orchestrator extends EventEmitter<OrchestratorEvents> {
  private app = express();
  private server: Server | null = null;
  private projectRepo: ProjectRepository;
  private taskRepo: TaskRepository;
  private runRepo: RunRepository;
  private pool: WorkerPool;

  constructor() {
    super();
    const db = getDb();
    const config = loadConfig();

    this.projectRepo = new ProjectRepository(db);
    this.taskRepo = new TaskRepository(db);
    this.runRepo = new RunRepository(db);
    this.pool = new WorkerPool(
      this.runRepo,
      this.taskRepo,
      this.projectRepo,
      config.maxConcurrentWorkers,
    );

    this.pool.on('event', (event) => this.emit('event', event));
    this.setupRoutes();
  }

  private setupRoutes(): void {
    this.app.use(express.json());

    // Health
    this.app.get('/health', (_req, res) => {
      res.json({ status: 'ok', uptime: process.uptime() });
    });

    // Status
    this.app.get('/status', (_req, res) => {
      res.json({
        pool: this.pool.status,
        projects: this.projectRepo.list().length,
      });
    });

    // Projects
    this.app.get('/projects', (_req, res) => {
      res.json(this.projectRepo.list());
    });

    this.app.post('/projects', (req, res) => {
      try {
        const input = req.body as CreateProjectInput;
        const project = this.projectRepo.create(input);
        res.status(201).json(project);
      } catch (err) {
        res.status(400).json({ error: (err as Error).message });
      }
    });

    this.app.get('/projects/:id', (req, res) => {
      const project = this.projectRepo.getById(req.params.id);
      if (!project) return res.status(404).json({ error: 'Project not found' });
      res.json(project);
    });

    this.app.delete('/projects/:id', (req, res) => {
      const removed = this.projectRepo.remove(req.params.id);
      if (!removed) return res.status(404).json({ error: 'Project not found' });
      res.json({ ok: true });
    });

    // Tasks
    this.app.get('/tasks', (req, res) => {
      const filters = {
        projectId: req.query.projectId as string | undefined,
        status: req.query.status as any,
      };
      res.json(this.taskRepo.list(filters));
    });

    this.app.post('/tasks', (req, res) => {
      try {
        const input = req.body as CreateTaskInput;
        const project = this.projectRepo.getById(input.projectId);
        if (!project) return res.status(400).json({ error: 'Project not found' });

        const task = this.taskRepo.create({
          ...input,
          baseBranch: input.baseBranch ?? project.defaultBranch,
        });

        const runId = this.pool.dispatch(task, project);
        const run = this.runRepo.getById(runId);

        res.status(201).json({ task, run });
      } catch (err) {
        res.status(400).json({ error: (err as Error).message });
      }
    });

    this.app.get('/tasks/:id', (req, res) => {
      const task = this.taskRepo.getById(req.params.id);
      if (!task) return res.status(404).json({ error: 'Task not found' });
      res.json(task);
    });

    this.app.post('/tasks/:id/cancel', (req, res) => {
      const cancelled = this.pool.cancel(req.params.id);
      if (!cancelled) {
        const task = this.taskRepo.getById(req.params.id);
        if (!task) return res.status(404).json({ error: 'Task not found' });
        return res.status(400).json({ error: 'Task is not cancellable' });
      }
      res.json({ ok: true });
    });

    // Runs
    this.app.get('/runs/:id', (req, res) => {
      const run = this.runRepo.getById(req.params.id);
      if (!run) return res.status(404).json({ error: 'Run not found' });
      res.json(run);
    });

    this.app.get('/runs/:id/logs', (req, res) => {
      const since = req.query.since as string | undefined;
      const logs = this.runRepo.getLogs(req.params.id, since);
      res.json(logs);
    });

    // SSE endpoint for real-time events
    this.app.get('/events', (req, res) => {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const handler = (event: RunEvent) => {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      };

      this.pool.on('event', handler);

      req.on('close', () => {
        this.pool.off('event', handler);
      });
    });
  }

  async start(port: number = ORCHESTRATOR_PORT): Promise<void> {
    return new Promise((resolve) => {
      this.server = this.app.listen(port, () => {
        console.log(`Minion orchestrator running on port ${port}`);
        resolve();
      });
    });
  }

  async stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.server) {
        this.server.close(() => resolve());
      } else {
        resolve();
      }
    });
  }
}
