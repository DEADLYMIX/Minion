import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { MINION_DATA_DIR } from '@minion/shared';

export interface MinionConfig {
  maxConcurrentWorkers: number;
  defaultBaseBranch: string;
  claudeCommand: string;
}

const CONFIG_PATH = join(MINION_DATA_DIR, 'config.json');

const DEFAULT_CONFIG: MinionConfig = {
  maxConcurrentWorkers: 3,
  defaultBaseBranch: 'main',
  claudeCommand: 'claude',
};

export function loadConfig(): MinionConfig {
  try {
    if (existsSync(CONFIG_PATH)) {
      const raw = readFileSync(CONFIG_PATH, 'utf-8');
      return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    }
  } catch {
    // Fall through to default
  }
  return { ...DEFAULT_CONFIG };
}

export function saveConfig(config: Partial<MinionConfig>): MinionConfig {
  const current = loadConfig();
  const merged = { ...current, ...config };

  mkdirSync(MINION_DATA_DIR, { recursive: true });
  writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2));

  return merged;
}
