import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { api } from '../api.js';

export const runCommand = new Command('run')
  .description('Dispatch a task to a minion')
  .argument('<task>', 'Task description')
  .option('--project <id>', 'Project ID')
  .option('--repo <path>', 'Repository path (auto-detects project)')
  .option('--branch <name>', 'Base branch (defaults to project default)')
  .option('--issue <url>', 'Related GitHub issue URL')
  .option('--priority <level>', 'Priority: low, normal, high, urgent', 'normal')
  .action(async (taskDescription: string, options) => {
    const spinner = ora('Dispatching task...').start();

    try {
      // If --repo provided, find or create project
      let projectId = options.project;

      if (!projectId && options.repo) {
        const projects = await api.listProjects();
        const match = projects.find((p: any) => p.repoPath === options.repo);
        if (match) {
          projectId = match.id;
        } else {
          spinner.text = 'Registering project...';
          const name = options.repo.split('/').pop() || 'project';
          const project = await api.createProject({
            name,
            repoPath: options.repo,
            defaultBranch: options.branch ?? 'main',
          });
          projectId = project.id;
        }
      }

      if (!projectId) {
        // Try to find a single project
        const projects = await api.listProjects();
        if (projects.length === 1) {
          projectId = projects[0].id;
        } else if (projects.length === 0) {
          spinner.fail('No projects registered. Use: minion projects add <path>');
          process.exit(1);
        } else {
          spinner.fail('Multiple projects found. Specify --project <id> or --repo <path>');
          process.exit(1);
        }
      }

      spinner.text = 'Dispatching task to minion...';
      const { task, run } = await api.createTask({
        projectId,
        title: taskDescription,
        description: taskDescription,
        baseBranch: options.branch,
        priority: options.priority,
        issueUrl: options.issue,
        source: 'cli',
      });

      spinner.succeed(chalk.green('Task dispatched!'));
      console.log();
      console.log(`  Task:  ${chalk.bold(task.id)}`);
      console.log(`  Run:   ${chalk.bold(run.id)}`);
      console.log(`  Title: ${task.title}`);
      console.log();
      console.log(`  ${chalk.dim('Stream logs:')} minion logs ${run.id}`);
      console.log(`  ${chalk.dim('Check status:')} minion status`);
    } catch (err) {
      spinner.fail(chalk.red(`Failed: ${(err as Error).message}`));
      process.exit(1);
    }
  });
