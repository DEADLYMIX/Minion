import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerGithubTools } from './tools/github.js';
import { registerFileSearchTools } from './tools/file-search.js';
import { registerCodeSearchTools } from './tools/code-search.js';
import { registerProjectContextTools } from './tools/project-context.js';

export function createServer(): McpServer {
  const server = new McpServer({
    name: 'minion-toolshed',
    version: '0.1.0',
  });

  registerGithubTools(server);
  registerFileSearchTools(server);
  registerCodeSearchTools(server);
  registerProjectContextTools(server);

  return server;
}
