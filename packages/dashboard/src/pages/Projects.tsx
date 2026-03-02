import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  FolderGit2,
  Plus,
  Trash2,
  GitBranch,
  Terminal,
} from 'lucide-react';
import { listProjects, createProject, removeProject } from '../lib/api.js';
import type { CreateProjectInput } from '@minion/shared';

function AddProjectForm({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<CreateProjectInput>({
    name: '',
    repoPath: '',
    defaultBranch: 'main',
    lintCommand: '',
    testCommand: '',
    buildCommand: '',
  });

  const mutation = useMutation({
    mutationFn: createProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      onClose();
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate({
      ...form,
      lintCommand: form.lintCommand || undefined,
      testCommand: form.testCommand || undefined,
      buildCommand: form.buildCommand || undefined,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-800 bg-slate-900 p-5"
    >
      <h2 className="mb-4 font-medium">Add New Project</h2>
      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-xs text-slate-400">Name</label>
          <input
            required
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            placeholder="my-project"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">
            Repository Path
          </label>
          <input
            required
            type="text"
            value={form.repoPath}
            onChange={(e) => setForm({ ...form, repoPath: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            placeholder="/path/to/repo"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">
            Default Branch
          </label>
          <input
            type="text"
            value={form.defaultBranch}
            onChange={(e) =>
              setForm({ ...form, defaultBranch: e.target.value })
            }
            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            placeholder="main"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs text-slate-400">
              Lint Command
            </label>
            <input
              type="text"
              value={form.lintCommand ?? ''}
              onChange={(e) =>
                setForm({ ...form, lintCommand: e.target.value })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              placeholder="npm run lint"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">
              Test Command
            </label>
            <input
              type="text"
              value={form.testCommand ?? ''}
              onChange={(e) =>
                setForm({ ...form, testCommand: e.target.value })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              placeholder="npm test"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">
              Build Command
            </label>
            <input
              type="text"
              value={form.buildCommand ?? ''}
              onChange={(e) =>
                setForm({ ...form, buildCommand: e.target.value })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              placeholder="npm run build"
            />
          </div>
        </div>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <button
          type="submit"
          disabled={mutation.isPending}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
        >
          {mutation.isPending ? 'Adding...' : 'Add Project'}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800"
        >
          Cancel
        </button>
      </div>
      {mutation.isError && (
        <p className="mt-3 text-sm text-red-400">
          {(mutation.error as Error).message}
        </p>
      )}
    </form>
  );
}

export function Projects() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: listProjects,
  });

  const removeMutation = useMutation({
    mutationFn: removeProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Projects</h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage your registered repositories
          </p>
        </div>
        {!showForm && (
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-500"
          >
            <Plus className="h-4 w-4" />
            Add Project
          </button>
        )}
      </div>

      {showForm && <AddProjectForm onClose={() => setShowForm(false)} />}

      {isLoading ? (
        <div className="flex items-center justify-center py-16 text-slate-500">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-600 border-t-blue-400" />
        </div>
      ) : projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-slate-900 py-16 text-slate-500">
          <FolderGit2 className="mb-2 h-8 w-8" />
          <p className="text-sm">No projects registered</p>
          <p className="mt-1 text-xs">Add a project to get started</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {projects.map((project) => (
            <div
              key={project.id}
              className="rounded-xl border border-slate-800 bg-slate-900 p-5"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-medium">{project.name}</h3>
                  <p className="mt-1 font-mono text-xs text-slate-500">
                    {project.repoPath}
                  </p>
                </div>
                <button
                  onClick={() => removeMutation.mutate(project.id)}
                  className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-red-500/10 hover:text-red-400"
                  title="Remove project"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                <div className="flex items-center gap-1">
                  <GitBranch className="h-3.5 w-3.5" />
                  {project.defaultBranch}
                </div>
                {project.testCommand && (
                  <div className="flex items-center gap-1">
                    <Terminal className="h-3.5 w-3.5" />
                    {project.testCommand}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
