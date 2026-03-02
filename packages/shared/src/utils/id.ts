import { nanoid } from 'nanoid';
import { BRANCH_PREFIX } from '../constants.js';

export function generateId(prefix?: string): string {
  const id = nanoid(12);
  return prefix ? `${prefix}_${id}` : id;
}

export function generateBranchName(taskTitle: string): string {
  const slug = taskTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  const suffix = nanoid(6);
  return `${BRANCH_PREFIX}${slug}-${suffix}`;
}
