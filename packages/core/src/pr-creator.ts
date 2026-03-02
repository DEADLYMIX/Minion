import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);

export interface PrCreateOptions {
  worktreePath: string;
  branchName: string;
  baseBranch: string;
  title: string;
  body: string;
}

export interface PrResult {
  url: string;
  number: number;
}

export async function createPr(options: PrCreateOptions): Promise<PrResult> {
  const { worktreePath, branchName, baseBranch, title, body } = options;

  // Stage and commit any remaining changes
  await exec('git', ['add', '-A'], { cwd: worktreePath });

  try {
    await exec('git', [
      'commit', '-m', `minion: ${title}`,
      '--allow-empty',
    ], { cwd: worktreePath });
  } catch {
    // No changes to commit, that's fine
  }

  // Push branch
  await exec('git', ['push', '-u', 'origin', branchName], { cwd: worktreePath });

  // Create PR with gh CLI
  const { stdout } = await exec('gh', [
    'pr', 'create',
    '--base', baseBranch,
    '--head', branchName,
    '--title', title,
    '--body', body,
  ], { cwd: worktreePath });

  const url = stdout.trim();
  const numberMatch = url.match(/\/pull\/(\d+)/);

  return {
    url,
    number: numberMatch ? parseInt(numberMatch[1], 10) : 0,
  };
}

export async function pushBranch(worktreePath: string, branchName: string): Promise<void> {
  await exec('git', ['push', '-u', 'origin', branchName], { cwd: worktreePath });
}
