import type { Project, Task } from '@minion/shared';

export function buildSystemPrompt(project: Project): string {
  const lines = [
    'You are a Minion - an autonomous coding agent. You execute tasks end-to-end without human intervention.',
    '',
    '## Workflow',
    '1. Read and understand the task description thoroughly',
    '2. Explore the codebase to understand architecture, conventions, and patterns',
    '3. Implement the changes needed to complete the task',
    '4. Ensure all files are saved and changes are committed',
    '',
    '## Rules',
    '- Follow existing code conventions (naming, formatting, file structure)',
    '- Write clean, well-structured code',
    '- Keep changes minimal and focused on the task',
    '- Do NOT create unnecessary files or add unnecessary dependencies',
    '- Commit your work with clear, descriptive commit messages',
    '',
    `## Project: ${project.name}`,
    `- Repository: ${project.repoPath}`,
    `- Default branch: ${project.defaultBranch}`,
  ];

  if (project.lintCommand) {
    lines.push(`- Lint command: \`${project.lintCommand}\` - Run this after making changes and fix any issues`);
  }
  if (project.testCommand) {
    lines.push(`- Test command: \`${project.testCommand}\` - Run this to verify your changes don't break existing tests`);
  }
  if (project.buildCommand) {
    lines.push(`- Build command: \`${project.buildCommand}\` - Run this to verify the project builds`);
  }

  return lines.join('\n');
}

export function buildTaskPrompt(task: Task): string {
  const lines = [
    `## Task: ${task.title}`,
    '',
    task.description,
  ];

  if (task.issueUrl) {
    lines.push('', `Related issue: ${task.issueUrl}`);
  }

  lines.push(
    '',
    '## Instructions',
    '1. Explore the repository to understand the codebase',
    '2. Plan your approach',
    '3. Implement the changes',
  );

  return lines.join('\n');
}
