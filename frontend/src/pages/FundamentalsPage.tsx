import React from 'react';
import { RotateCcw, Play } from 'lucide-react';
import { useGitverseStore } from '@/store/useGitverseStore';
import { ThreeStageVisualizer } from '@/components/visualizer/ThreeStageVisualizer';
import { PatchStagingPanel } from '@/components/visualizer/PatchStagingPanel';
import { CommitGraphSvg } from '@/components/visualizer/CommitGraphSvg';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

export function FundamentalsPage() {
  const { repoState, runCommand, resetRepo, editWorkingFile, stagePartialFile, commandHistory } = useGitverseStore();
  const latest = commandHistory[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Git Fundamentals — Three-Stage Architecture</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Watch files move interactively between Working Directory, Staging Area (Index), and Local Repository (HEAD).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => resetRepo('empty')}>
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Fresh Uninitialized Repo
          </Button>
          <Button size="sm" variant="secondary" onClick={() => resetRepo('basic')}>
            Load Basic Repo
          </Button>
        </div>
      </div>

      {/* Guided quick walkthrough */}
      <div className="p-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge tone="orange">Guided Flow</Badge>
          <Button size="sm" variant="secondary" onClick={() => runCommand('git init')}>
            <Play className="w-3 h-3" aria-hidden="true" /> 1. git init
          </Button>
          <Button size="sm" variant="secondary" onClick={() => runCommand('git add .')}>
            <Play className="w-3 h-3" aria-hidden="true" /> 2. git add .
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => runCommand('git commit -m "Initial commit"')}
          >
            <Play className="w-3 h-3" aria-hidden="true" /> 3. git commit -m &quot;Initial commit&quot;
          </Button>
          <Button size="sm" variant="ghost" onClick={() => runCommand('git status')}>
            git status
          </Button>
        </div>
      </div>

      {latest && (
        <div
          className={`p-3.5 rounded-xl border text-xs ${
            latest.ok
              ? 'border-[var(--git-green)]/40 bg-[var(--git-green-soft)]'
              : 'border-[var(--git-red)]/40 bg-[var(--git-red-soft)]'
          }`}
        >
          <div className="font-mono font-semibold">$ {latest.command}</div>
          <div className="mt-1">{latest.explanation}</div>
          {(latest.stdout || latest.stderr) && (
            <pre className="mt-2 p-2 rounded bg-[#0b0f17] text-slate-200 font-mono overflow-x-auto">
              {latest.stdout || latest.stderr}
            </pre>
          )}
        </div>
      )}

      <ThreeStageVisualizer
        state={repoState}
        onRunCommand={(cmd) => runCommand(cmd)}
        onEditFile={editWorkingFile}
      />

      <PatchStagingPanel
        state={repoState}
        onStagePartial={stagePartialFile}
        onEditFile={editWorkingFile}
      />

      <CommitGraphSvg state={repoState} height={280} compact title="Resulting Commit Graph" />
    </div>
  );
}
