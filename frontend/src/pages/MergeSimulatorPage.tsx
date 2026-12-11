import React, { useState } from 'react';
import { GitMerge, RotateCcw, AlertTriangle } from 'lucide-react';
import { executeGitCommand } from '@/engine/gitEngine';
import { createSampleRepo } from '@/engine/repoHelpers';
import { CommitGraphSvg } from '@/components/visualizer/CommitGraphSvg';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

type MergeDemoMode = 'ff' | '3way' | 'noff' | 'squash' | 'conflict';

function createMergeScenario(mode: MergeDemoMode) {
  if (mode === 'conflict') return createSampleRepo('conflict');
  if (mode === 'ff') {
    let s = createSampleRepo('basic');
    s = executeGitCommand(s, 'git switch -c feat/ff').state;
    s = executeGitCommand(s, 'echo "ff1" > ff.ts').state;
    s = executeGitCommand(s, 'git add ff.ts').state;
    s = executeGitCommand(s, 'git commit -m "feat: fast-forward 1"').state;
    s = executeGitCommand(s, 'echo "ff2" >> ff.ts').state;
    s = executeGitCommand(s, 'git add ff.ts').state;
    s = executeGitCommand(s, 'git commit -m "feat: fast-forward 2"').state;
    s = executeGitCommand(s, 'git switch main').state;
    return s;
  }
  return createSampleRepo('branched');
}

export function MergeSimulatorPage() {
  const [mode, setMode] = useState<MergeDemoMode>('3way');
  const [state, setState] = useState(() => createMergeScenario('3way'));
  const [output, setOutput] = useState('Select a merge strategy and execute to visualize the resulting commit DAG.');

  const switchMode = (nextMode: MergeDemoMode) => {
    setMode(nextMode);
    setState(createMergeScenario(nextMode));
    setOutput(`Loaded "${nextMode}" scenario ready to merge.`);
  };

  const runMerge = () => {
    const cmd =
      mode === 'ff'
        ? 'git merge feat/ff'
        : mode === 'noff'
          ? 'git merge --no-ff feature/auth'
          : mode === 'squash'
            ? 'git merge --squash feature/auth'
            : mode === 'conflict'
              ? 'git merge feature/config'
              : 'git merge feature/auth';

    const res = executeGitCommand(state, cmd);
    setState(res.state);
    setOutput(`$ ${cmd}\n${res.stdout || res.stderr}\n\n→ ${res.explanation}`);
  };

  const finishSquash = () => {
    const res = executeGitCommand(state, 'git commit -m "feat(auth): squashed auth feature"');
    setState(res.state);
    setOutput(`$ git commit -m "feat(auth): squashed auth feature"\n${res.stdout}\n\n→ ${res.explanation}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Merge Simulator</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Compare Fast-Forward, Three-Way Merge, No-Fast-Forward (`--no-ff`), Squash Merge (`--squash`), and Merge Conflicts.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => switchMode(mode)}>
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset Scenario
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'ff' as const, label: 'Fast-Forward' },
          { id: '3way' as const, label: 'Three-Way Merge' },
          { id: 'noff' as const, label: 'No-FF (--no-ff)' },
          { id: 'squash' as const, label: 'Squash (--squash)' },
          { id: 'conflict' as const, label: 'Merge Conflict' },
        ].map((tab) => (
          <Button
            key={tab.id}
            size="sm"
            variant={mode === tab.id ? 'primary' : 'secondary'}
            onClick={() => switchMode(tab.id)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      <div className="p-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GitMerge className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
            <span className="text-sm font-semibold">Merge Action</span>
            {state.mergeState?.inProgress && (
              <Badge tone="red">
                <AlertTriangle className="w-3 h-3" aria-hidden="true" /> Conflict in Progress
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" onClick={runMerge}>
              Execute Merge
            </Button>
            {mode === 'squash' && (
              <Button size="sm" variant="success" onClick={finishSquash}>
                Commit Squashed Snapshot
              </Button>
            )}
            {state.mergeState?.inProgress && (
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  const res = executeGitCommand(state, 'git merge --abort');
                  setState(res.state);
                  setOutput(res.explanation);
                }}
              >
                git merge --abort
              </Button>
            )}
          </div>
        </div>
        <pre className="p-3 rounded-lg bg-[#0b0f17] text-slate-200 text-xs font-mono overflow-x-auto whitespace-pre-wrap">
          {output}
        </pre>
      </div>

      <CommitGraphSvg state={state} height={370} title="Merge Topology Visualizer" />
    </div>
  );
}
