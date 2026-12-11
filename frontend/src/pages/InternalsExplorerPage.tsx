import React, { useState } from 'react';
import { Cpu, Folder, FileCode, RotateCcw } from 'lucide-react';
import { gitBlobHash } from '@/engine/hash';
import { executeGitCommand } from '@/engine/gitEngine';
import { createSampleRepo } from '@/engine/repoHelpers';
import { InternalsGraph } from '@/components/visualizer/InternalsGraph';
import { PackfileVisualizer } from '@/components/visualizer/PackfileVisualizer';
import { CommitGraphSvg } from '@/components/visualizer/CommitGraphSvg';
import { useGitverseStore } from '@/store/useGitverseStore';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

export function InternalsExplorerPage() {
  const { repoState, runCommand } = useGitverseStore();
  const [hashInput, setHashInput] = useState('hello\n');
  const computed = gitBlobHash(hashInput);

  // Side-by-side Reset vs Revert visualizer state
  const [resetSim, setResetSim] = useState(() => createSampleRepo('branched'));
  const [revertSim, setRevertSim] = useState(() => createSampleRepo('branched'));
  const [resetLog, setResetLog] = useState('Click an action below to see how Reset modifies HEAD, Index, and Working Tree.');
  const [revertLog, setRevertLog] = useState('Click Revert HEAD to see how Revert creates a safe forward inverse commit.');

  const runResetDemo = (mode: '--soft' | '--mixed' | '--hard') => {
    const fresh = createSampleRepo('branched');
    const res = executeGitCommand(fresh, `git reset ${mode} HEAD~1`);
    setResetSim(res.state);
    setResetLog(res.explanation);
  };

  const runRevertDemo = () => {
    const fresh = createSampleRepo('branched');
    const res = executeGitCommand(fresh, 'git revert HEAD');
    setRevertSim(res.state);
    setRevertLog(res.explanation);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Git Internals Explorer &amp; Reset vs Revert</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Inspect `.git/` object storage (Blobs, Trees, Commits, Tags), live SHA-1 object hashing, and Reset vs Revert side-by-side.
        </p>
      </div>

      {/* .git Directory Map & SHA-1 Hash Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[var(--git-purple)]" aria-hidden="true" />
              Inside `.git/` Directory
            </h2>
            <Badge tone="purple">Content-Addressable Store</Badge>
          </div>
          <ul className="space-y-1.5 text-xs font-mono">
            <li className="flex items-center gap-2"><FileCode className="w-3.5 h-3.5 text-[var(--git-orange)]" /> HEAD — symbolic ref or detached SHA-1</li>
            <li className="flex items-center gap-2"><FileCode className="w-3.5 h-3.5 text-[var(--git-yellow)]" /> index — binary Staging Area snapshot</li>
            <li className="flex items-center gap-2"><Folder className="w-3.5 h-3.5 text-[var(--git-green)]" /> objects/ — {Object.keys(repoState.objects.blobs).length} blobs, {Object.keys(repoState.objects.trees).length} trees, {Object.keys(repoState.objects.commits).length} commits</li>
            <li className="flex items-center gap-2"><Folder className="w-3.5 h-3.5 text-[var(--git-blue)]" /> refs/ — heads ({Object.keys(repoState.branches).length}), remotes ({Object.keys(repoState.remoteBranches).length}), tags ({Object.keys(repoState.tags).length})</li>
            <li className="flex items-center gap-2"><Folder className="w-3.5 h-3.5 text-[var(--text-muted)]" /> logs/HEAD — {repoState.reflog.length} reflog entries</li>
          </ul>
        </div>

        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Live Git Object SHA-1 Calculator (`git hash-object`)</h2>
            <Badge tone="orange">{computed.size} bytes</Badge>
          </div>
          <textarea
            rows={3}
            value={hashInput}
            onChange={(e) => setHashInput(e.target.value)}
            aria-label="Blob content to hash"
            className="w-full p-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono text-xs"
          />
          <div className="p-2.5 rounded-lg bg-[#0b0f17] text-slate-200 font-mono text-xs space-y-1">
            <div className="text-slate-400">Header + Payload: &quot;blob {computed.size}\0...&quot;</div>
            <div className="text-[var(--git-green)] break-all">SHA-1: {computed.id}</div>
          </div>
        </div>
      </div>

      {/* Object Graph Explorer */}
      <InternalsGraph state={repoState} />

      {/* Packfile & Delta Compression Explorer */}
      <PackfileVisualizer state={repoState} onRunCommand={(cmd) => runCommand(cmd)} />

      {/* Side-by-Side Reset vs Revert Visualizer */}
      <section className="space-y-3 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Reset vs Revert — Side-by-Side Visualizer</h2>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setResetSim(createSampleRepo('branched'));
              setRevertSim(createSampleRepo('branched'));
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset Both
          </Button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <div className="space-y-3 p-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[var(--git-red)]">git reset (Moves Branch Pointer)</span>
              <div className="flex gap-1.5">
                <Button size="sm" variant="secondary" onClick={() => runResetDemo('--soft')}>--soft</Button>
                <Button size="sm" variant="secondary" onClick={() => runResetDemo('--mixed')}>--mixed</Button>
                <Button size="sm" variant="danger" onClick={() => runResetDemo('--hard')}>--hard</Button>
              </div>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">{resetLog}</p>
            <CommitGraphSvg state={resetSim} height={260} compact title="Reset Result (Old commit becomes unreachable)" />
          </div>

          <div className="space-y-3 p-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[var(--git-green)]">git revert (Safe Forward Undo)</span>
              <Button size="sm" variant="success" onClick={runRevertDemo}>
                git revert HEAD
              </Button>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">{revertLog}</p>
            <CommitGraphSvg state={revertSim} height={260} compact title="Revert Result (Adds inverse commit)" />
          </div>
        </div>
      </section>
    </div>
  );
}
