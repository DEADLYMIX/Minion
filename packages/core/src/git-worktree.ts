import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join } from 'node:path';
import { rm } from 'node:fs/promises';
import { WORKTREE_DIR } from '@minion/shared';
import type { DiffStats } from '@minion/shared';

const exec = promisify(execFile);

export interface WorktreeInfo {
  path: string;
  branch: string;
  baseBranch: string;
}

export async function createWorktree(
  repoPath: string,
  branchName: string,
  baseBranch: string,
): Promise<WorktreeInfo> {
  const worktreeBase = join(repoPath, WORKTREE_DIR);
  const worktreePath = join(worktreeBase, branchName.replace(/\//g, '-'));

  // Fetch latest
  try {
    await exec('git', ['fetch', 'origin', baseBranch], { cwd: repoPath });
  } catch {
    // May fail if no remote, continue anyway
  }

  // Create worktree with new branch from base
  await exec('git', [
    'worktree', 'add',
    '-b', branchName,
    worktreePath,
    `origin/${baseBranch}`,
  ], { cwd: repoPath });

  return { path: worktreePath, branch: branchName, baseBranch };
}

export async function removeWorktree(
  repoPath: string,
  worktreePath: string,
  branchName: string,
): Promise<void> {
  try {
    await exec('git', ['worktree', 'remove', worktreePath, '--force'], { cwd: repoPath });
  } catch {
    // Worktree may already be removed, try rm
    await rm(worktreePath, { recursive: true, force: true });
    await exec('git', ['worktree', 'prune'], { cwd: repoPath });
  }

  // Clean up branch
  try {
    await exec('git', ['branch', '-D', branchName], { cwd: repoPath });
  } catch {
    // Branch may not exist
  }
}

export async function getDiffStats(worktreePath: string, baseBranch: string): Promise<DiffStats> {
  try {
    const { stdout } = await exec('git', [
      'diff', '--stat', `origin/${baseBranch}...HEAD`,
    ], { cwd: worktreePath });

    const lines = stdout.trim().split('\n');
    const summaryLine = lines[lines.length - 1] ?? '';

    const filesMatch = summaryLine.match(/(\d+) files? changed/);
    const insertionsMatch = summaryLine.match(/(\d+) insertions?/);
    const deletionsMatch = summaryLine.match(/(\d+) deletions?/);

    return {
      filesChanged: filesMatch ? parseInt(filesMatch[1], 10) : 0,
      insertions: insertionsMatch ? parseInt(insertionsMatch[1], 10) : 0,
      deletions: deletionsMatch ? parseInt(deletionsMatch[1], 10) : 0,
    };
  } catch {
    return { filesChanged: 0, insertions: 0, deletions: 0 };
  }
}

export async function listWorktrees(repoPath: string): Promise<string[]> {
  const { stdout } = await exec('git', ['worktree', 'list', '--porcelain'], { cwd: repoPath });
  return stdout
    .split('\n')
    .filter(line => line.startsWith('worktree '))
    .map(line => line.replace('worktree ', ''));
}

export async function hasChanges(worktreePath: string): Promise<boolean> {
  const { stdout } = await exec('git', ['status', '--porcelain'], { cwd: worktreePath });
  return stdout.trim().length > 0;
}
