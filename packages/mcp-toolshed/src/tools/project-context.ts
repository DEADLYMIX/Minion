import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

const CONFIG_FILES = [
  'package.json',
  'tsconfig.json',
  'tsconfig.base.json',
  '.eslintrc.json',
  '.eslintrc.js',
  'eslint.config.js',
  'eslint.config.mjs',
  '.prettierrc',
  '.prettierrc.json',
  'prettier.config.js',
  'turbo.json',
  'nx.json',
  'pnpm-workspace.yaml',
  'lerna.json',
  'Cargo.toml',
  'pyproject.toml',
  'go.mod',
  'Makefile',
  'Dockerfile',
  'docker-compose.yml',
  'docker-compose.yaml',
  '.github/workflows',
];

export function registerProjectContextTools(server: McpServer): void {
  server.tool(
    'project_config',
    {
      projectPath: z.string().describe('Absolute path to the project root'),
    },
    async ({ projectPath }) => {
      const sections: string[] = [];

      // Detect project type and gather config files
      sections.push('# Project Configuration\n');

      for (const configFile of CONFIG_FILES) {
        const fullPath = join(projectPath, configFile);

        if (!existsSync(fullPath)) continue;

        const stat = statSync(fullPath);

        if (stat.isDirectory()) {
          // For directories like .github/workflows, list their contents
          try {
            const entries = readdirSync(fullPath);
            sections.push(`## ${configFile}/`);
            sections.push(`Files: ${entries.join(', ')}\n`);
          } catch {
            // Skip unreadable dirs
          }
        } else if (stat.isFile()) {
          try {
            const content = readFileSync(fullPath, 'utf-8');
            // Only include files up to a reasonable size
            if (content.length <= 10_000) {
              sections.push(`## ${configFile}`);
              sections.push('```');
              sections.push(content.trim());
              sections.push('```\n');
            } else {
              sections.push(`## ${configFile}`);
              sections.push(`(${(content.length / 1024).toFixed(1)} KB - too large to display inline)\n`);
            }
          } catch {
            // Skip unreadable files
          }
        }
      }

      // List top-level directory structure
      try {
        const entries = readdirSync(projectPath);
        const dirs: string[] = [];
        const files: string[] = [];

        for (const entry of entries) {
          if (entry.startsWith('.') && entry !== '.github') continue;
          if (entry === 'node_modules' || entry === 'dist' || entry === 'build') continue;

          const stat = statSync(join(projectPath, entry));
          if (stat.isDirectory()) {
            dirs.push(entry + '/');
          } else {
            files.push(entry);
          }
        }

        sections.push('## Directory Structure (top-level)');
        sections.push([...dirs.sort(), ...files.sort()].join('\n'));
        sections.push('');
      } catch {
        // Skip if we can't read the directory
      }

      return {
        content: [{ type: 'text', text: sections.join('\n') }],
      };
    },
  );

  server.tool(
    'recent_runs',
    {
      dataDir: z.string().describe('Absolute path to the Minion data directory (~/.minion)'),
    },
    async ({ dataDir }) => {
      const dbPath = join(dataDir, 'minion.db');

      if (!existsSync(dbPath)) {
        return {
          content: [{ type: 'text', text: 'No Minion database found. No previous runs available.' }],
        };
      }

      // Read the database file info as a basic check
      const stat = statSync(dbPath);
      const lines = [
        '# Recent Minion Runs',
        '',
        `Database: ${dbPath}`,
        `Database size: ${(stat.size / 1024).toFixed(1)} KB`,
        `Last modified: ${stat.mtime.toISOString()}`,
        '',
        'Note: For detailed run history, use the Minion CLI (`minion runs list`).',
        'The database contains task and run information managed by the Minion orchestrator.',
      ];

      return {
        content: [{ type: 'text', text: lines.join('\n') }],
      };
    },
  );
}
