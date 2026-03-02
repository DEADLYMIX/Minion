import { Command } from 'commander';
import chalk from 'chalk';
import Table from 'cli-table3';
import { resolve } from 'node:path';
import { api } from '../api.js';

export const projectsCommand = new Command('projects')
  .description('Manage project registry');

projectsCommand
  .command('add')
  .description('Register a project')
  .argument('<path>', 'Path to git repository')
  .option('--name <name>', 'Project name')
  .option('--branch <branch>', 'Default branch', 'main')
  .option('--lint <cmd>', 'Lint command')
  .option('--test <cmd>', 'Test command')
  .option('--build <cmd>', 'Build command')
  .action(async (repoPath: string, options) => {
    try {
      const absPath = resolve(repoPath);
      const name = options.name ?? absPath.split('/').pop() ?? 'project';

      const project = await api.createProject({
        name,
        repoPath: absPath,
        defaultBranch: options.branch,
        lintCommand: options.lint,
        testCommand: options.test,
        buildCommand: options.build,
      });

      console.log(chalk.green(`Project registered: ${project.name}`));
      console.log(`  ID: ${project.id}`);
      console.log(`  Path: ${project.repoPath}`);
      console.log(`  Branch: ${project.defaultBranch}`);
    } catch (err) {
      console.error(chalk.red(`Error: ${(err as Error).message}`));
      process.exit(1);
    }
  });

projectsCommand
  .command('list')
  .description('List registered projects')
  .action(async () => {
    try {
      const projects = await api.listProjects();

      if (projects.length === 0) {
        console.log(chalk.dim('No projects registered. Use: minion projects add <path>'));
        return;
      }

      const table = new Table({
        head: ['ID', 'Name', 'Path', 'Branch'],
        style: { head: ['cyan'] },
      });

      for (const p of projects) {
        table.push([p.id, p.name, p.repoPath, p.defaultBranch]);
      }

      console.log(table.toString());
    } catch (err) {
      console.error(chalk.red(`Error: ${(err as Error).message}`));
      process.exit(1);
    }
  });

projectsCommand
  .command('remove')
  .description('Unregister a project')
  .argument('<id>', 'Project ID')
  .action(async (id: string) => {
    try {
      await api.removeProject(id);
      console.log(chalk.green('Project removed.'));
    } catch (err) {
      console.error(chalk.red(`Error: ${(err as Error).message}`));
      process.exit(1);
    }
  });
