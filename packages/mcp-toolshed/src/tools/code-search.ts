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

export function registerCodeSearchTools(server: McpServer): void {
  server.tool(
    'code_search',
    {
      pattern: z.string().describe('Regex pattern to search for in file contents'),
      cwd: z.string().describe('Root directory to search from (absolute path)'),
      fileGlob: z.string().optional().describe('Optional glob to filter files (e.g. "*.ts", "*.{js,jsx}")'),
      caseSensitive: z.boolean().optional().describe('Whether search is case-sensitive (default: true)'),
      contextLines: z.number().int().min(0).max(10).optional().describe('Number of context lines before and after match (default: 2)'),
      maxResults: z.number().int().min(1).max(500).optional().describe('Max number of matching lines (default: 100)'),
    },
    async ({ pattern, cwd, fileGlob, caseSensitive, contextLines, maxResults }) => {
      const args = [
        '--json',
        '--line-number',
        '--no-heading',
        '--color', 'never',
      ];

      if (caseSensitive === false) {
        args.push('--ignore-case');
      }

      const ctx = contextLines ?? 2;
      if (ctx > 0) {
        args.push('--context', String(ctx));
      }

      args.push('--max-count', String(maxResults ?? 100));

      if (fileGlob) {
        args.push('--glob', fileGlob);
      }

      // Exclude common non-source dirs
      args.push(
        '--glob', '!node_modules',
        '--glob', '!dist',
        '--glob', '!.git',
        '--glob', '!build',
        '--glob', '!coverage',
      );

      args.push('--', pattern, '.');

      try {
        const { stdout } = await execFileAsync('rg', args, {
          cwd,
          maxBuffer: 10 * 1024 * 1024,
          timeout: 30_000,
        });

        // Parse ripgrep JSON output into human-readable text
        const lines = stdout.trim().split('\n').filter(Boolean);
        const output: string[] = [];
        let currentFile = '';

        for (const line of lines) {
          try {
            const entry = JSON.parse(line);
            if (entry.type === 'match') {
              const data = entry.data;
              const file = data.path?.text ?? '';
              if (file !== currentFile) {
                if (currentFile) output.push('');
                output.push(`--- ${file} ---`);
                currentFile = file;
              }
              const lineNum = data.line_number ?? '?';
              const text = data.lines?.text?.trimEnd() ?? '';
              output.push(`${lineNum}: ${text}`);
            } else if (entry.type === 'context') {
              const data = entry.data;
              const lineNum = data.line_number ?? '?';
              const text = data.lines?.text?.trimEnd() ?? '';
              output.push(`${lineNum}  ${text}`);
            }
          } catch {
            // Non-JSON line, skip
          }
        }

        if (output.length === 0) {
          return {
            content: [{ type: 'text', text: `No matches found for pattern "${pattern}" in ${cwd}` }],
          };
        }

        return {
          content: [{ type: 'text', text: truncate(output.join('\n')) }],
        };
      } catch (err: unknown) {
        // rg exits with code 1 when no matches found
        const error = err as { code?: number; message?: string };
        if (error.code === 1) {
          return {
            content: [{ type: 'text', text: `No matches found for pattern "${pattern}" in ${cwd}` }],
          };
        }
        throw new Error(`ripgrep search failed: ${error.message ?? String(err)}`);
      }
    },
  );
}
