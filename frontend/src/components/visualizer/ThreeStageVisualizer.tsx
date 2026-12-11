import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FolderEdit,
  Layers,
  Database,
  ArrowRight,
  Plus,
  Check,
  RotateCcw,
  FileText,
  AlertTriangle,
} from 'lucide-react';
import { getFileStatuses, getHeadCommitId, getHeadSnapshot } from '@/engine/repoHelpers';
import { gitBlobHash } from '@/engine/hash';
import type { GitRepoState } from '@/engine/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface ThreeStageVisualizerProps {
  state: GitRepoState;
  onRunCommand: (cmd: string) => void;
  onEditFile?: (path: string, content: string) => void;
}

export function ThreeStageVisualizer({
  state,
  onRunCommand,
  onEditFile,
}: ThreeStageVisualizerProps) {
  const [newFileName, setNewFileName] = useState('');
  const [commitMsg, setCommitMsg] = useState('');
  const [inspectedFile, setInspectedFile] = useState<string | null>(null);

  const statuses = getFileStatuses(state);
  const statusMap = new Map(statuses.map((s) => [s.path, s]));
  const headSnap = getHeadSnapshot(state);
  const headId = getHeadCommitId(state);

  const workingFiles = Object.keys(state.workingTree).sort();
  const indexFiles = Object.keys(state.index).sort();
  const repoFiles = Object.keys(headSnap).sort();

  const handleCreateFile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newFileName.trim();
    if (!cleaned) return;
    if (onEditFile) {
      onEditFile(cleaned, `// Created ${cleaned}\nexport const updated = true;\n`);
    } else {
      onRunCommand(`echo "// Created ${cleaned}" > ${cleaned}`);
    }
    setNewFileName('');
  };

  const handleQuickCommit = (e: React.FormEvent) => {
    e.preventDefault();
    const msg = commitMsg.trim() || 'feat: snapshot staged changes';
    onRunCommand(`git commit -m "${msg.replace(/"/g, '\\"')}"`);
    setCommitMsg('');
  };

  return (
    <div className="space-y-4">
      {!state.initialized && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-[var(--git-orange)]/40 bg-[var(--git-orange-soft)]">
          <div className="text-sm">
            <strong className="text-[var(--git-orange)]">Step 1:</strong> Initialize this directory with{' '}
            <code>git init</code> to create the Staging Area (Index) and Local Repository (<code>.git/</code>).
          </div>
          <Button variant="primary" size="sm" onClick={() => onRunCommand('git init')}>
            Run git init
          </Button>
        </div>
      )}

      {state.initialized && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[var(--git-orange)]">Working Dir ({workingFiles.length})</span>
            <motion.span
              key={`add-${indexFiles.length}`}
              initial={{ x: -6, opacity: 0.4 }}
              animate={{ x: 0, opacity: 1 }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--git-yellow-soft)] text-[var(--git-yellow)] font-mono text-[11px]"
            >
              git add →
            </motion.span>
            <span className="font-semibold text-[var(--git-yellow)]">Index ({indexFiles.length})</span>
            <motion.span
              key={`commit-${headId ?? 'unborn'}`}
              initial={{ x: -6, opacity: 0.4 }}
              animate={{ x: 0, opacity: 1 }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--git-green-soft)] text-[var(--git-green)] font-mono text-[11px]"
            >
              git commit →
            </motion.span>
            <span className="font-semibold text-[var(--git-green)]">
              Repo ({Object.keys(state.objects.commits).length} commits)
            </span>
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">Click any filename below to edit &amp; diff</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        {/* Stage 1: Working Directory */}
        <section
          aria-label="Working Directory"
          className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-col"
        >
          <div className="p-3.5 border-b border-[var(--border-default)] flex items-center justify-between gap-2 bg-[var(--bg-elevated)]/50 rounded-t-xl">
            <div className="flex items-center gap-2">
              <FolderEdit className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
              <h3 className="text-sm font-semibold">1. Working Directory</h3>
            </div>
            <Badge tone="orange">{workingFiles.length} files</Badge>
          </div>
          <div className="p-3.5 flex-1 space-y-2">
            <p className="text-xs text-[var(--text-secondary)]">
              Live files on your disk. Edits here are untracked or modified until staged.
            </p>
            <ul className="space-y-2">
              <AnimatePresence mode="popLayout">
                {workingFiles.map((file) => {
                  const st = statusMap.get(file);
                  const isUntracked = st?.category === 'untracked';
                  const isModified = st?.workingStatus === 'M';
                  const isConflicted = st?.category === 'conflicted';

                  return (
                    <motion.li
                      key={file}
                      layout
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)]/40"
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <FileText className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                        <button
                          type="button"
                          onClick={() => setInspectedFile(file)}
                          className="text-xs font-mono truncate hover:text-[var(--git-orange)] hover:underline cursor-pointer text-left"
                        >
                          {file}
                        </button>
                        {isConflicted && (
                          <Badge tone="red">
                            <AlertTriangle className="w-3 h-3" aria-hidden="true" /> conflict
                          </Badge>
                        )}
                        {isUntracked && <Badge tone="red">untracked</Badge>}
                        {isModified && <Badge tone="yellow">modified</Badge>}
                        {!st && state.initialized && <Badge tone="green">clean</Badge>}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Simulate editing file"
                          onClick={() =>
                            onRunCommand(`echo "// edit ${new Date().getSeconds()}s" >> ${file}`)
                          }
                        >
                          Edit
                        </Button>
                        {state.initialized && (isUntracked || isModified || isConflicted) && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onRunCommand(`git add ${file}`)}
                            aria-label={`Stage ${file}`}
                          >
                            Stage <ArrowRight className="w-3 h-3" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>

            <form onSubmit={handleCreateFile} className="pt-2 flex gap-2">
              <input
                type="text"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                placeholder="new-file.ts"
                aria-label="New file name"
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
              />
              <Button type="submit" size="sm" variant="secondary">
                <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add File
              </Button>
            </form>
          </div>
        </section>

        {/* Stage 2: Staging Area / Index */}
        <section
          aria-label="Staging Area (Index)"
          className="rounded-xl border border-[var(--git-yellow)]/35 bg-[var(--bg-surface)] flex flex-col"
        >
          <div className="p-3.5 border-b border-[var(--border-default)] flex items-center justify-between gap-2 bg-[var(--git-yellow-soft)] rounded-t-xl">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[var(--git-yellow)]" aria-hidden="true" />
              <h3 className="text-sm font-semibold">2. Staging Area (.git/index)</h3>
            </div>
            <Badge tone="yellow">{indexFiles.length} indexed</Badge>
          </div>
          <div className="p-3.5 flex-1 space-y-2">
            <p className="text-xs text-[var(--text-secondary)]">
              Draft snapshot for the next commit. Run <code>git add</code> to update or{' '}
              <code>git restore --staged</code> to unstage.
            </p>
            {!state.initialized ? (
              <p className="text-xs italic text-[var(--text-muted)] py-6 text-center">
                No Index yet — initialize repository first.
              </p>
            ) : (
              <>
                <ul className="space-y-2">
                  <AnimatePresence mode="popLayout">
                    {indexFiles.map((file) => {
                      const st = statusMap.get(file);
                      const isStaged = st && (st.indexStatus === 'A' || st.indexStatus === 'M');
                      return (
                        <motion.li
                          key={file}
                          layout
                          initial={{ opacity: 0, x: -12 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 12 }}
                          className="flex items-center justify-between gap-2 p-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)]/40"
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <FileText className="w-3.5 h-3.5 shrink-0 text-[var(--git-yellow)]" aria-hidden="true" />
                            <span className="text-xs font-mono truncate">{file}</span>
                            {st?.indexStatus === 'A' && <Badge tone="green">new</Badge>}
                            {st?.indexStatus === 'M' && <Badge tone="yellow">staged mod</Badge>}
                          </div>
                          {isStaged && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => onRunCommand(`git restore --staged ${file}`)}
                            >
                              <RotateCcw className="w-3 h-3" aria-hidden="true" /> Unstage
                            </Button>
                          )}
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>
                <div className="pt-2 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => onRunCommand('git add .')}>
                    git add .
                  </Button>
                </div>
              </>
            )}
          </div>
        </section>

        {/* Stage 3: Local Repository (.git/objects) */}
        <section
          aria-label="Local Repository"
          className="rounded-xl border border-[var(--git-green)]/35 bg-[var(--bg-surface)] flex flex-col"
        >
          <div className="p-3.5 border-b border-[var(--border-default)] flex items-center justify-between gap-2 bg-[var(--git-green-soft)] rounded-t-xl">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[var(--git-green)]" aria-hidden="true" />
              <h3 className="text-sm font-semibold">3. Local Repository (HEAD)</h3>
            </div>
            <Badge tone="green">
              {headId ? headId.slice(0, 7) : 'unborn'}
            </Badge>
          </div>
          <div className="p-3.5 flex-1 space-y-2">
            <p className="text-xs text-[var(--text-secondary)]">
              Immutable snapshots saved in <code>.git/objects</code>.{' '}
              {headId && state.objects.commits[headId]
                ? `Latest: "${state.objects.commits[headId].message}"`
                : 'No commits recorded yet.'}
            </p>
            <ul className="space-y-1.5">
              {repoFiles.map((file) => (
                <li
                  key={file}
                  className="flex items-center justify-between gap-2 p-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)]/30"
                >
                  <span className="text-xs font-mono truncate">{file}</span>
                  <Badge tone="green">
                    <Check className="w-3 h-3" aria-hidden="true" /> committed
                  </Badge>
                </li>
              ))}
            </ul>

            {state.initialized && (
              <form onSubmit={handleQuickCommit} className="pt-2 flex gap-2">
                <input
                  type="text"
                  value={commitMsg}
                  onChange={(e) => setCommitMsg(e.target.value)}
                  placeholder="feat: commit message"
                  aria-label="Commit message"
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                />
                <Button type="submit" size="sm" variant="success">
                  Commit
                </Button>
              </form>
            )}
          </div>
        </section>
      </div>

      {inspectedFile && (
        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
              <span className="text-sm font-semibold font-mono">{inspectedFile}</span>
              {inspectedFile in state.workingTree && (
                <Badge tone="purple" className="font-mono">
                  blob {gitBlobHash(state.workingTree[inspectedFile]).id.slice(0, 7)}
                </Badge>
              )}
            </div>
            <Button size="sm" variant="ghost" onClick={() => setInspectedFile(null)}>
              Close Inspector
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="space-y-1">
              <div className="font-semibold text-[var(--git-orange)]">Working Directory (Editable)</div>
              <textarea
                rows={5}
                value={state.workingTree[inspectedFile] ?? ''}
                onChange={(e) => onEditFile?.(inspectedFile, e.target.value)}
                aria-label={`Edit ${inspectedFile}`}
                className="w-full p-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono text-[11px]"
              />
            </div>
            <div className="space-y-1">
              <div className="font-semibold text-[var(--git-yellow)]">Staging Area (Index)</div>
              <pre className="p-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] font-mono text-[11px] min-h-[108px] overflow-x-auto">
                {state.index[inspectedFile] ?? '(not staged)'}
              </pre>
            </div>
            <div className="space-y-1">
              <div className="font-semibold text-[var(--git-green)]">HEAD Commit Snapshot</div>
              <pre className="p-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] font-mono text-[11px] min-h-[108px] overflow-x-auto">
                {headSnap[inspectedFile] ?? '(not in HEAD)'}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
