import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, unlinkSync, mkdirSync } from 'node:fs';
import { ORCHESTRATOR_URL, PID_FILE, LOG_FILE, MINION_DATA_DIR } from '@minion/shared';

export const daemonCommand = new Command('daemon')
  .description('Manage the minion daemon');

daemonCommand
  .command('start')
  .description('Start the daemon in background')
  .option('--foreground', 'Run in foreground')
  .action(async (options) => {
    // Check if already running
    if (await isDaemonRunning()) {
      console.log(chalk.yellow('Daemon is already running.'));
      return;
    }

    if (options.foreground) {
      console.log(chalk.blue('Starting daemon in foreground...'));
      const { Orchestrator } = await import('@minion/core');
      const orchestrator = new Orchestrator();
      await orchestrator.start();

      const shutdown = async () => {
        console.log('\nShutting down...');
        await orchestrator.stop();
        process.exit(0);
      };
      process.on('SIGINT', shutdown);
      process.on('SIGTERM', shutdown);
      return;
    }

    const spinner = ora('Starting daemon...').start();

    mkdirSync(MINION_DATA_DIR, { recursive: true });

    // Find the core package entry for daemon mode
    const coreEntry = new URL(import.meta.resolve('@minion/core')).pathname;

    const child = spawn(process.execPath, [
      '--import', 'tsx',
      coreEntry,
    ], {
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env },
    });

    // Write PID
    writeFileSync(PID_FILE, String(child.pid));
    child.unref();

    // Wait a moment and check health
    await new Promise(r => setTimeout(r, 2000));

    try {
      await fetch(`${ORCHESTRATOR_URL}/health`);
      spinner.succeed(chalk.green(`Daemon started (PID: ${child.pid})`));
    } catch {
      spinner.succeed(chalk.yellow(`Daemon started (PID: ${child.pid}) - checking health...`));
    }
  });

daemonCommand
  .command('stop')
  .description('Stop the daemon')
  .action(async () => {
    if (!existsSync(PID_FILE)) {
      console.log(chalk.dim('No daemon PID file found.'));
      return;
    }

    const pid = parseInt(readFileSync(PID_FILE, 'utf-8').trim(), 10);

    try {
      process.kill(pid, 'SIGTERM');
      console.log(chalk.green(`Daemon stopped (PID: ${pid})`));
    } catch {
      console.log(chalk.dim('Daemon process not found.'));
    }

    unlinkSync(PID_FILE);
  });

daemonCommand
  .command('status')
  .description('Check daemon status')
  .action(async () => {
    try {
      const health = await (await fetch(`${ORCHESTRATOR_URL}/health`)).json() as any;
      console.log(chalk.green('Daemon is running'));
      console.log(`  Uptime: ${Math.floor(health.uptime)}s`);
    } catch {
      console.log(chalk.red('Daemon is not running'));
      if (existsSync(PID_FILE)) {
        console.log(chalk.dim('  Stale PID file exists. Run: minion daemon start'));
      }
    }
  });

async function isDaemonRunning(): Promise<boolean> {
  try {
    await fetch(`${ORCHESTRATOR_URL}/health`);
    return true;
  } catch {
    return false;
  }
}
