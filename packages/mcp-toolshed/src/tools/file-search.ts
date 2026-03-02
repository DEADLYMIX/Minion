import { glob } from 'glob';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

const MAX_RESULTS = 200;

export function registerFileSearchTools(server: McpServer): void {
  server.tool(
    'file_search',
    {
      pattern: z.string().describe('Glob pattern to match files (e.g. "**/*.ts", "src/**/test*.js")'),
      cwd: z.string().describe('Root directory to search from (absolute path)'),
      ignore: z.array(z.string()).optional().describe('Glob patterns to exclude (defaults to node_modules, dist, .git)'),
    },
    async ({ pattern, cwd, ignore }) => {
      const ignorePatterns = ignore ?? [
        '**/node_modules/**',
        '**/dist/**',
        '**/.git/**',
        '**/build/**',
        '**/coverage/**',
      ];

      const files = await glob(pattern, {
        cwd,
        nodir: true,
        ignore: ignorePatterns,
        absolute: false,
      });

      const sorted = files.sort();
      const truncated = sorted.length > MAX_RESULTS;
      const results = truncated ? sorted.slice(0, MAX_RESULTS) : sorted;

      const lines = [
        `Found ${sorted.length} file(s) matching "${pattern}" in ${cwd}`,
      ];

      if (truncated) {
        lines.push(`(showing first ${MAX_RESULTS} of ${sorted.length})`);
      }

      lines.push('', ...results);

      return {
        content: [{ type: 'text', text: lines.join('\n') }],
      };
    },
  );
}
