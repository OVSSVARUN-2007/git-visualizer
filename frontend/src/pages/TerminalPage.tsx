import React from 'react';
import { useGitverseStore } from '@/store/useGitverseStore';
import { getCurrentBranch, getFileStatuses } from '@/engine/repoHelpers';
import { GitTerminal } from '@/components/terminal/GitTerminal';
import { RealSandboxFileDrawer } from '@/components/terminal/RealSandboxFileDrawer';
import { CommitGraphSvg } from '@/components/visualizer/CommitGraphSvg';
import { Badge } from '@/components/ui/Badge';

export function TerminalPage() {
  const { repoState, terminalMode, setTerminalMode, runCommand, resetRepo } = useGitverseStore();
  const branchLabel =
    getCurrentBranch(repoState) ??
    (repoState.HEAD.type === 'detached' ? repoState.HEAD.commitId.slice(0, 7) : 'unborn');
  const statuses = getFileStatuses(repoState);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Interactive Git Terminal</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Switch seamlessly between offline deterministic Simulation Mode and isolated Real Sandbox Mode backed by genuine Git.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 space-y-4">
          <GitTerminal
            mode={terminalMode}
            onModeChange={setTerminalMode}
            branchLabel={branchLabel}
            onExecuteSimulation={runCommand}
            onReset={() => resetRepo('basic')}
          />
          {terminalMode === 'real' && <RealSandboxFileDrawer />}
        </div>

        <div className="xl:col-span-5 space-y-4">
          <CommitGraphSvg state={repoState} height={300} compact title="Simulation Graph Sync" />

          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Working Tree &amp; Index Changes</h2>
              <Badge tone={statuses.length === 0 ? 'green' : 'yellow'}>
                {statuses.length === 0 ? 'clean' : `${statuses.length} pending`}
              </Badge>
            </div>
            {statuses.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">Working tree matches HEAD cleanly.</p>
            ) : (
              <ul className="space-y-1 text-xs font-mono">
                {statuses.map((s) => (
                  <li key={s.path} className="flex items-center justify-between px-2 py-1 rounded bg-[var(--bg-canvas)]">
                    <span>{s.path}</span>
                    <Badge tone={s.category === 'conflicted' ? 'red' : s.category === 'staged' ? 'green' : 'yellow'}>
                      {s.indexStatus}{s.workingStatus} ({s.category})
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
