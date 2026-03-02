import { Command } from 'commander';
import chalk from 'chalk';
import { api } from '../api.js';

const LEVEL_COLORS: Record<string, (s: string) => string> = {
  info: chalk.blue,
  warn: chalk.yellow,
  error: chalk.red,
  debug: chalk.gray,
};

export const logsCommand = new Command('logs')
  .description('Stream logs for a run')
  .argument('<run-id>', 'Run ID to view logs for')
  .option('-f, --follow', 'Follow log output (poll for new logs)')
  .action(async (runId: string, options) => {
    try {
      const run = await api.getRun(runId);
      console.log(chalk.bold(`\nRun: ${run.id}`));
      console.log(`  Status: ${run.status}`);
      console.log(`  Branch: ${run.branchName ?? 'N/A'}`);
      if (run.phase) console.log(`  Phase: ${run.phase}`);
      console.log();

      let since: string | undefined;

      const printLogs = async () => {
        const logs = await api.getRunLogs(runId, since);
        for (const log of logs) {
          const colorFn = LEVEL_COLORS[log.level] ?? chalk.white;
          const ts = new Date(log.timestamp).toLocaleTimeString();
          const phase = log.phase ? chalk.dim(`[${log.phase}]`) : '';
          console.log(`${chalk.dim(ts)} ${colorFn(log.level.toUpperCase().padEnd(5))} ${phase} ${log.message}`);
          since = log.timestamp;
        }
        return logs.length > 0;
      };

      await printLogs();

      if (options.follow) {
        const isTerminal = ['success', 'failure', 'cancelled'];
        const poll = async () => {
          while (true) {
            await new Promise(r => setTimeout(r, 2000));
            await printLogs();

            const currentRun = await api.getRun(runId);
            if (isTerminal.includes(currentRun.status)) {
              await printLogs();
              console.log();
              console.log(chalk.bold(`Run ${currentRun.status === 'success' ? chalk.green('completed') : chalk.red('failed')}`));
              if (currentRun.errorMessage) {
                console.log(chalk.red(`  Error: ${currentRun.errorMessage}`));
              }
              break;
            }
          }
        };
        await poll();
      }
    } catch (err) {
      console.error(chalk.red(`Error: ${(err as Error).message}`));
      process.exit(1);
    }
  });
