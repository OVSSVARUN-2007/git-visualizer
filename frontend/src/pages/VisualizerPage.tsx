import React, { useState } from 'react';
import { RotateCcw, SkipForward, Undo2 } from 'lucide-react';
import { useGitverseStore } from '@/store/useGitverseStore';
import { getCurrentBranch, type SampleRepoPreset } from '@/engine/repoHelpers';
import type { GitCommit } from '@/engine/types';
import { CommitGraphSvg } from '@/components/visualizer/CommitGraphSvg';
import { CommitInspector } from '@/components/visualizer/CommitInspector';
import { CommitDiffComparator } from '@/components/visualizer/CommitDiffComparator';
import { BisectLabPanel } from '@/components/visualizer/BisectLabPanel';
import { ThreeStageVisualizer } from '@/components/visualizer/ThreeStageVisualizer';
import { GitTerminal } from '@/components/terminal/GitTerminal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

const PRESETS: { id: SampleRepoPreset; label: string }[] = [
  { id: 'branched', label: 'Branched Feature Repo' },
  { id: 'basic', label: 'Basic Linear Repo' },
  { id: 'conflict', label: 'Conflict Ready' },
  { id: 'rebase', label: 'Rebase Ready' },
  { id: 'recovery', label: 'Reflog Recovery' },
  { id: 'bisect', label: 'Bisect Regression (6 commits)' },
  { id: 'empty', label: 'Empty Repo' },
];

const DEMO_SCRIPT = [
  'git switch -c feat/api',
  'echo "export const api = true;" > api.ts',
  'git add api.ts',
  'git commit -m "feat: add api module"',
  'git switch main',
  'git merge --no-ff feat/api',
];

export function VisualizerPage() {
  const {
    repoState,
    repoSnapshots,
    activePreset,
    terminalMode,
    setTerminalMode,
    runCommand,
    undoLastCommand,
    resetRepo,
    editWorkingFile,
    importRepoState,
    commandHistory,
  } = useGitverseStore();

  const [selectedCommit, setSelectedCommit] = useState<GitCommit | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [triggerCmd, setTriggerCmd] = useState<{ id: number; command: string } | null>(null);

  const branchLabel =
    getCurrentBranch(repoState) ??
    (repoState.HEAD.type === 'detached' ? repoState.HEAD.commitId.slice(0, 7) : 'unborn');

  const handleStepNext = () => {
    const cmd = DEMO_SCRIPT[stepIdx % DEMO_SCRIPT.length];
    setTriggerCmd({ id: Date.now(), command: cmd });
    setStepIdx((i) => i + 1);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Git Visual Laboratory</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Live interactive Commit DAG, Three-Stage Architecture, Commit Inspector, and synchronized Terminal.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activePreset}
            onChange={(e) => {
              resetRepo(e.target.value as SampleRepoPreset);
              setSelectedCommit(null);
              setStepIdx(0);
            }}
            aria-label="Choose repository preset"
            className="px-3 py-1.5 text-xs rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]"
          >
            {PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                Preset: {p.label}
              </option>
            ))}
          </select>
          <Button size="sm" variant="outline" onClick={handleStepNext}>
            <SkipForward className="w-3.5 h-3.5" aria-hidden="true" /> Step Demo ({(stepIdx % DEMO_SCRIPT.length) + 1}/{DEMO_SCRIPT.length})
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={repoSnapshots.length === 0}
            onClick={() => {
              undoLastCommand();
              setSelectedCommit(null);
            }}
          >
            <Undo2 className="w-3.5 h-3.5" aria-hidden="true" /> Undo ({repoSnapshots.length})
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              resetRepo(activePreset);
              setSelectedCommit(null);
              setStepIdx(0);
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset
          </Button>
        </div>
      </div>

      {/* Commit Graph Canvas */}
      <CommitGraphSvg
        state={repoState}
        selectedCommitId={selectedCommit?.id}
        onSelectCommit={setSelectedCommit}
        height={360}
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-6 space-y-4">
          <GitTerminal
            mode={terminalMode}
            onModeChange={setTerminalMode}
            branchLabel={branchLabel}
            onExecuteSimulation={runCommand}
            onReset={() => resetRepo(activePreset)}
            externalCommandTrigger={triggerCmd}
          />
        </div>

        <div className="xl:col-span-6 space-y-4">
          <CommitInspector commit={selectedCommit} />

          {/* Repository State Summary */}
          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Live Repository Pointers</h2>
              <Badge tone="blue">{Object.keys(repoState.branches).length} branches</Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
              <div className="p-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-default)]">
                <span className="text-[var(--text-muted)]">HEAD → </span>
                <span className="text-[var(--git-orange)]">
                  {repoState.HEAD.type === 'branch'
                    ? `refs/heads/${repoState.HEAD.ref}`
                    : repoState.HEAD.type === 'detached'
                      ? `detached (${repoState.HEAD.commitId.slice(0, 7)})`
                      : `unborn (${repoState.HEAD.ref})`}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-default)]">
                <span className="text-[var(--text-muted)]">Stashes: </span>
                <span>{repoState.stashes.length}</span>
                <span className="text-[var(--text-muted)] ml-3">Reflog: </span>
                <span>{repoState.reflog.length}</span>
              </div>
            </div>
            {commandHistory[0] && (
              <div className="p-3 rounded-lg bg-[var(--bg-elevated)]/60 text-xs">
                <span className="font-semibold text-[var(--git-orange)]">Latest operation: </span>
                {commandHistory[0].explanation}
              </div>
            )}
          </div>
        </div>
      </div>

      <ThreeStageVisualizer
        state={repoState}
        onRunCommand={(cmd) => runCommand(cmd)}
        onEditFile={editWorkingFile}
      />

      <CommitDiffComparator state={repoState} onImportState={importRepoState} />

      <BisectLabPanel
        state={repoState}
        onRunCommand={(cmd) => runCommand(cmd)}
        onResetPreset={(p) => resetRepo(p)}
      />
    </div>
  );
}
