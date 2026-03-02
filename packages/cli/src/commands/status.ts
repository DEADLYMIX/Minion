import { Command } from 'commander';
import chalk from 'chalk';
import Table from 'cli-table3';
import { api } from '../api.js';

const STATUS_COLORS: Record<string, (s: string) => string> = {
  pending: chalk.gray,
  queued: chalk.yellow,
  running: chalk.blue,
  success: chalk.green,
  failure: chalk.red,
  cancelled: chalk.dim,
};

export const statusCommand = new Command('status')
  .description('Show active and recent tasks')
  .option('--all', 'Show all tasks, not just recent')
  .option('--project <id>', 'Filter by project')
  .action(async (options) => {
    try {
      const [status, tasks] = await Promise.all([
        api.status(),
        api.listTasks({ projectId: options.project }),
      ]);

      console.log(chalk.bold('\nMinion Status'));
      console.log(`  Workers: ${chalk.cyan(status.pool.active)}/${status.pool.maxConcurrent} active, ${chalk.yellow(status.pool.queued)} queued`);
      console.log(`  Projects: ${status.projects}`);
      console.log();

      const displayTasks = options.all ? tasks : tasks.slice(0, 10);

      if (displayTasks.length === 0) {
        console.log(chalk.dim('  No tasks found.'));
        return;
      }

      const table = new Table({
        head: ['ID', 'Status', 'Title', 'PR', 'Created'],
        style: { head: ['cyan'] },
      });

      for (const task of displayTasks) {
        const colorFn = STATUS_COLORS[task.status] ?? chalk.white;
        table.push([
          task.id,
          colorFn(task.status),
          task.title.slice(0, 50),
          task.prUrl ? chalk.underline(task.prUrl) : chalk.dim('-'),
          new Date(task.createdAt).toLocaleString(),
        ]);
      }

      console.log(table.toString());

      if (!options.all && tasks.length > 10) {
        console.log(chalk.dim(`\n  Showing 10/${tasks.length}. Use --all to see all.`));
      }
    } catch (err) {
      console.error(chalk.red(`Error: ${(err as Error).message}`));
      console.error(chalk.dim('Is the daemon running? Try: minion daemon start'));
      process.exit(1);
    }
  });
