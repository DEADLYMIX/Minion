export interface Project {
  id: string;
  name: string;
  repoPath: string;
  defaultBranch: string;
  lintCommand: string | null;
  testCommand: string | null;
  buildCommand: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectInput {
  name: string;
  repoPath: string;
  defaultBranch?: string;
  lintCommand?: string;
  testCommand?: string;
  buildCommand?: string;
}
