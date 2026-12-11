import React, { useState } from 'react';
import { GitBranch, Plus, Trash2, ArrowRightLeft, RotateCcw } from 'lucide-react';
import { executeGitCommand } from '@/engine/gitEngine';
import { createSampleRepo, getCurrentBranch, getHeadCommitId } from '@/engine/repoHelpers';
import { CommitGraphSvg } from '@/components/visualizer/CommitGraphSvg';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

export function BranchPlaygroundPage() {
  const [state, setState] = useState(() => createSampleRepo('branched'));
  const [branchInput, setBranchInput] = useState('feature/payments');
  const [commitMsg, setCommitMsg] = useState('feat: update branch work');
  const [lastMsg, setLastMsg] = useState('Create branches, switch HEAD, make divergent commits, or inspect Detached HEAD.');

  const run = (cmd: string) => {
    const res = executeGitCommand(state, cmd);
    setState(res.state);
    setLastMsg(res.ok ? res.explanation : `${res.stderr} — ${res.explanation}`);
  };

  const currentBranch = getCurrentBranch(state);
  const headId = getHeadCommitId(state);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Branch Playground</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Visualize 41-byte branch pointers, HEAD switching, branch divergence, and Detached HEAD recovery.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setState(createSampleRepo('branched'))}>
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset Playground
        </Button>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Create Branch
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={branchInput}
              onChange={(e) => setBranchInput(e.target.value)}
              aria-label="New branch name"
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            />
            <Button
              size="sm"
              variant="primary"
              onClick={() => run(`git switch -c ${branchInput.trim()}`)}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Switch -c
            </Button>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Commit on Current Pointer
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={commitMsg}
              onChange={(e) => setCommitMsg(e.target.value)}
              aria-label="Commit message"
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            />
            <Button
              size="sm"
              variant="success"
              onClick={() => {
                const step = state.stepCounter + 1;
                const s1 = executeGitCommand(state, `echo "step ${step}" >> work.txt`);
                const s2 = executeGitCommand(s1.state, 'git add work.txt');
                const s3 = executeGitCommand(s2.state, `git commit -m "${commitMsg.replace(/"/g, '\\"')}"`);
                setState(s3.state);
                setLastMsg(s3.explanation);
              }}
            >
              Commit
            </Button>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Detached HEAD Demo
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => run('git checkout HEAD~1')}>
              Checkout HEAD~1
            </Button>
            <Button size="sm" variant="outline" onClick={() => run('git merge-base main feature/auth')}>
              Find merge-base
            </Button>
          </div>
        </div>
      </div>

      {/* Active Branches list */}
      <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <GitBranch className="w-4 h-4 text-[var(--git-blue)]" aria-hidden="true" />
            Branch Pointers
          </div>
          <Badge tone={currentBranch ? 'orange' : 'red'}>
            HEAD: {currentBranch ?? `DETACHED (${headId?.slice(0, 7)})`}
          </Badge>
        </div>

        <div className="flex flex-wrap gap-2">
          {Object.entries(state.branches).map(([bName, cid]) => {
            const active = currentBranch === bName;
            return (
              <div
                key={bName}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-mono ${
                  active
                    ? 'border-[var(--git-orange)] bg-[var(--git-orange-soft)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-canvas)]'
                }`}
              >
                <span className="font-semibold">{bName}</span>
                <span className="text-[var(--text-muted)]">({cid.slice(0, 7)})</span>
                {!active && (
                  <>
                    <Button size="sm" variant="ghost" onClick={() => run(`git switch ${bName}`)}>
                      <ArrowRightLeft className="w-3 h-3" aria-hidden="true" /> Switch
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => run(`git branch -d ${bName}`)}>
                      <Trash2 className="w-3 h-3 text-[var(--git-red)]" aria-hidden="true" />
                    </Button>
                  </>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-xs text-[var(--text-secondary)] bg-[var(--bg-elevated)]/60 p-2.5 rounded-lg">
          {lastMsg}
        </p>
      </div>

      <CommitGraphSvg state={state} height={380} title="Branch Pointer Topology" />
    </div>
  );
}
