import React, { useState } from 'react';
import { FileCode, FolderTree, GitCommit, Tag, ArrowRight } from 'lucide-react';
import { getCurrentBranch, getHeadCommitId } from '@/engine/repoHelpers';
import type { GitRepoState } from '@/engine/types';
import { Badge } from '@/components/ui/Badge';

interface InternalsGraphProps {
  state: GitRepoState;
}

export function InternalsGraph({ state }: InternalsGraphProps) {
  const headCommitId = getHeadCommitId(state);
  const [selectedCommitId, setSelectedCommitId] = useState<string | null>(headCommitId);

  const activeCommitId =
    selectedCommitId && state.objects.commits[selectedCommitId]
      ? selectedCommitId
      : headCommitId;
  const activeCommit = activeCommitId ? state.objects.commits[activeCommitId] : null;
  const activeTree = activeCommit ? state.objects.trees[activeCommit.treeId] : null;
  const [selectedBlobId, setSelectedBlobId] = useState<string | null>(null);
  const activeBlob = selectedBlobId
    ? state.objects.blobs[selectedBlobId]
    : activeTree?.entries[0]
      ? state.objects.blobs[activeTree.entries[0].id]
      : null;

  const branchName = getCurrentBranch(state);

  if (!state.initialized || !activeCommit) {
    return (
      <div className="p-6 rounded-xl border border-dashed border-[var(--border-strong)] text-center text-sm text-[var(--text-secondary)]">
        Initialize a repository and make at least one commit to inspect `.git/objects` (Commits, Trees, Blobs).
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Commit selector strip */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[var(--text-secondary)]">Select Commit Object:</span>
        {Object.values(state.objects.commits)
          .sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1))
          .map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setSelectedCommitId(c.id);
                setSelectedBlobId(null);
              }}
              className={`px-2.5 py-1 rounded-md text-xs font-mono border cursor-pointer transition-colors ${
                c.id === activeCommit.id
                  ? 'border-[var(--git-orange)] bg-[var(--git-orange-soft)] text-[var(--git-orange)]'
                  : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {c.shortId} — {c.message.slice(0, 22)}
            </button>
          ))}
      </div>

      {/* Reference -> Commit -> Tree -> Blob pipeline */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-start">
        {/* HEAD & Refs */}
        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              .git/HEAD &amp; refs
            </span>
            <Badge tone="blue">Pointers</Badge>
          </div>
          <div className="p-2.5 rounded-lg bg-[var(--bg-elevated)] font-mono text-xs space-y-1">
            <div className="text-[var(--git-orange)] font-semibold">HEAD</div>
            <div className="flex items-center gap-1 text-[var(--text-secondary)]">
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
              {branchName ? `ref: refs/heads/${branchName}` : activeCommit.shortId}
            </div>
          </div>
          <div className="space-y-1">
            {Object.entries(state.branches).map(([b, id]) => (
              <div key={b} className="flex items-center justify-between text-xs font-mono px-2 py-1 rounded bg-[var(--bg-canvas)]">
                <span className="text-[var(--git-blue)]">refs/heads/{b}</span>
                <span>{id.slice(0, 7)}</span>
              </div>
            ))}
            {Object.values(state.tags).map((t) => (
              <div key={t.name} className="flex items-center justify-between text-xs font-mono px-2 py-1 rounded bg-[var(--bg-canvas)]">
                <span className="text-[var(--git-yellow)] inline-flex items-center gap-1">
                  <Tag className="w-3 h-3" aria-hidden="true" /> {t.name}
                </span>
                <span>{t.targetId.slice(0, 7)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Commit object */}
        <div className="rounded-xl border border-[var(--git-orange)]/40 bg-[var(--bg-surface)] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold inline-flex items-center gap-1.5">
              <GitCommit className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
              Commit Object
            </span>
            <Badge tone="orange">{activeCommit.shortId}</Badge>
          </div>
          <pre className="p-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-default)] text-[11px] font-mono overflow-x-auto whitespace-pre-wrap break-all">
{`tree ${activeCommit.treeId.slice(0, 12)}...
${activeCommit.parents.map((p) => `parent ${p.slice(0, 12)}...`).join('\n') || '(root commit)'}
author ${activeCommit.author}

${activeCommit.message}`}
          </pre>
        </div>

        {/* Tree object */}
        <div className="rounded-xl border border-[var(--git-green)]/40 bg-[var(--bg-surface)] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold inline-flex items-center gap-1.5">
              <FolderTree className="w-4 h-4 text-[var(--git-green)]" aria-hidden="true" />
              Tree Object
            </span>
            <Badge tone="green">{activeTree?.id.slice(0, 7) ?? 'none'}</Badge>
          </div>
          <div className="space-y-1.5">
            {activeTree?.entries.map((entry) => (
              <button
                key={`${entry.name}-${entry.id}`}
                type="button"
                onClick={() => setSelectedBlobId(entry.id)}
                className={`w-full text-left p-2 rounded-lg border text-xs font-mono flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  activeBlob?.id === entry.id
                    ? 'border-[var(--git-purple)] bg-[var(--git-purple-soft)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <span className="truncate">
                  <span className="text-[var(--text-muted)]">{entry.mode}</span> {entry.name}
                </span>
                <span className="text-[var(--git-purple)] shrink-0">{entry.id.slice(0, 7)}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Blob object */}
        <div className="rounded-xl border border-[var(--git-purple)]/40 bg-[var(--bg-surface)] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold inline-flex items-center gap-1.5">
              <FileCode className="w-4 h-4 text-[var(--git-purple)]" aria-hidden="true" />
              Blob Object
            </span>
            <Badge tone="purple">{activeBlob ? `${activeBlob.size} B` : '0 B'}</Badge>
          </div>
          {activeBlob ? (
            <>
              <div className="text-[11px] font-mono text-[var(--text-secondary)] break-all">
                SHA-1: {activeBlob.id}
              </div>
              <pre className="p-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-default)] text-[11px] font-mono overflow-x-auto max-h-48">
                {activeBlob.content}
              </pre>
            </>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">Select a tree entry to inspect its blob.</p>
          )}
        </div>
      </div>
    </div>
  );
}
