import React from 'react';
import { GitCommit as GitCommitIcon, Clock, User, FolderTree, FileText } from 'lucide-react';
import type { GitCommit } from '@/engine/types';
import { Badge } from '@/components/ui/Badge';

interface CommitInspectorProps {
  commit: GitCommit | null;
}

export function CommitInspector({ commit }: CommitInspectorProps) {
  if (!commit) {
    return (
      <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 text-xs text-[var(--text-secondary)]">
        Click any commit node in the graph to inspect its SHA-1 hash, parent commits, tree ID, and file snapshot.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitCommitIcon className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
          <h3 className="text-sm font-semibold">{commit.message}</h3>
        </div>
        <Badge tone="orange" className="font-mono">
          {commit.shortId}
        </Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[var(--text-secondary)]">
        <div className="flex items-center gap-1.5 font-mono truncate">
          <User className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{commit.author}</span>
        </div>
        <div className="flex items-center gap-1.5 font-mono">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{commit.timestamp.replace('T', ' ').slice(0, 19)} UTC</span>
        </div>
        <div className="flex items-center gap-1.5 font-mono truncate">
          <FolderTree className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>tree {commit.treeId.slice(0, 12)}</span>
        </div>
        <div className="font-mono truncate">
          parents:{' '}
          {commit.parents.length > 0
            ? commit.parents.map((p) => p.slice(0, 7)).join(', ')
            : '(root commit)'}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-medium text-[var(--text-secondary)]">
          Snapshot ({Object.keys(commit.snapshot).length} files)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {Object.entries(commit.snapshot).map(([path, content]) => (
            <div
              key={path}
              className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-2"
            >
              <div className="flex items-center gap-1.5 text-xs font-mono font-medium mb-1">
                <FileText className="w-3 h-3 text-[var(--git-blue)]" aria-hidden="true" />
                {path}
              </div>
              <pre className="text-[11px] font-mono text-[var(--text-secondary)] overflow-x-auto max-h-20">
                {content}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
