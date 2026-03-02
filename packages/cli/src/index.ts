#!/usr/bin/env node
import { Command } from 'commander';
import { runCommand } from './commands/run.js';
import { statusCommand } from './commands/status.js';
import { logsCommand } from './commands/logs.js';
import { projectsCommand } from './commands/projects.js';
import { daemonCommand } from './commands/daemon.js';

const program = new Command()
  .name('minion')
  .description('Autonomous coding agent - dispatch tasks, get PRs')
  .version('0.1.0');

program.addCommand(runCommand);
program.addCommand(statusCommand);
program.addCommand(logsCommand);
program.addCommand(projectsCommand);
program.addCommand(daemonCommand);

program.parse();
