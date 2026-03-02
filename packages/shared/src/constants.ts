export const ORCHESTRATOR_PORT = 4747;
export const ORCHESTRATOR_HOST = 'localhost';
export const ORCHESTRATOR_URL = `http://${ORCHESTRATOR_HOST}:${ORCHESTRATOR_PORT}`;

export const MAX_CONCURRENT_WORKERS = 3;
export const TASK_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
export const CLAUDE_SESSION_TIMEOUT_MS = 25 * 60 * 1000; // 25 minutes

export const BRANCH_PREFIX = 'minion/';
export const WORKTREE_DIR = '.minion-worktrees';

export const DB_FILENAME = 'minion.db';
export const CONFIG_DIR = '.minion';
export const CONFIG_FILENAME = 'config.json';

export const MINION_DATA_DIR = (() => {
  const home = process.env.HOME || process.env.USERPROFILE || '~';
  return `${home}/${CONFIG_DIR}`;
})();

export const DB_PATH = `${MINION_DATA_DIR}/${DB_FILENAME}`;

export const PID_FILE = `${MINION_DATA_DIR}/daemon.pid`;
export const LOG_FILE = `${MINION_DATA_DIR}/daemon.log`;
