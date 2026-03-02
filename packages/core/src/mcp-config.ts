import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';

export interface McpConfigOptions {
  /** Absolute path to the mcp-toolshed index.js entry point */
  toolshedEntryPath?: string;
}

/**
 * Generates a temporary MCP config JSON file for use with `claude --mcp-config`.
 *
 * The config points to the minion-toolshed MCP server so that Claude Code sessions
 * spawned by Minion workers have access to the toolshed's tools.
 *
 * @returns The absolute path to the generated temporary config file.
 */
export function generateMcpConfig(options: McpConfigOptions = {}): string {
  const toolshedEntry = options.toolshedEntryPath ?? resolveToolshedEntry();

  const config = {
    mcpServers: {
      'minion-toolshed': {
        command: 'node',
        args: [toolshedEntry],
      },
    },
  };

  const dir = join(tmpdir(), 'minion-mcp');
  mkdirSync(dir, { recursive: true });

  const filename = `mcp-config-${randomBytes(4).toString('hex')}.json`;
  const configPath = join(dir, filename);

  writeFileSync(configPath, JSON.stringify(config, null, 2));

  return configPath;
}

/**
 * Resolves the path to the toolshed's compiled entry point.
 * Walks up from this file's location to find the monorepo root,
 * then locates the mcp-toolshed dist/index.js.
 */
function resolveToolshedEntry(): string {
  // In the built output, this file is at packages/core/dist/mcp-config.js
  // The toolshed entry is at packages/mcp-toolshed/dist/index.js
  // We resolve relative to this file using a known monorepo structure.
  const coreDistDir = new URL('.', import.meta.url).pathname;
  // coreDistDir = .../packages/core/dist/
  const packagesDir = join(coreDistDir, '..', '..');
  return join(packagesDir, 'mcp-toolshed', 'dist', 'index.js');
}
