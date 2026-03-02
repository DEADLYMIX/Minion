import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

const execFileAsync = promisify(execFile);

const MAX_OUTPUT_CHARS = 50_000;

function truncate(text: string, max = MAX_OUTPUT_CHARS): string {
  if (text.length <= max) return text;
  return text.slice(0, max) + '\n\n... [output truncated]';
}

async function runGh(args: string[], cwd?: string): Promise<string> {
  try {
    const { stdout } = await execFileAsync('gh', args, {
      cwd,
      maxBuffer: 10 * 1024 * 1024,
      timeout: 30_000,
    });
    return stdout;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`gh command failed: ${message}`);
  }
}

export function registerGithubTools(server: McpServer): void {
  server.tool(
    'github_get_issue',
    {
      repo: z.string().describe('Repository in owner/repo format'),
      number: z.number().int().positive().describe('Issue number'),
    },
    async ({ repo, number }) => {
      const output = await runGh([
        'issue', 'view', String(number),
        '--repo', repo,
        '--json', 'title,body,state,labels,assignees,comments,author,createdAt,updatedAt',
      ]);

      return {
        content: [{ type: 'text', text: truncate(output) }],
      };
    },
  );

  server.tool(
    'github_pr_comments',
    {
      repo: z.string().describe('Repository in owner/repo format'),
      number: z.number().int().positive().describe('Pull request number'),
    },
    async ({ repo, number }) => {
      const output = await runGh([
        'pr', 'view', String(number),
        '--repo', repo,
        '--json', 'title,body,state,comments,reviews,reviewRequests,author,createdAt,updatedAt',
      ]);

      return {
        content: [{ type: 'text', text: truncate(output) }],
      };
    },
  );

  server.tool(
    'github_search',
    {
      query: z.string().describe('Search query for GitHub code search'),
      repo: z.string().optional().describe('Optional: limit search to a specific repo (owner/repo format)'),
      limit: z.number().int().min(1).max(100).optional().describe('Max number of results (default: 30)'),
    },
    async ({ query, repo, limit }) => {
      const args = ['search', 'code', query];

      if (repo) {
        args.push('--repo', repo);
      }

      args.push('--limit', String(limit ?? 30));

      const output = await runGh(args);

      return {
        content: [{ type: 'text', text: truncate(output) }],
      };
    },
  );
}
