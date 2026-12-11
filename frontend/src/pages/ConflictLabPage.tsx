import React, { useState } from 'react';
import { AlertTriangle, Check, GitMerge, RotateCcw } from 'lucide-react';
import { executeGitCommand } from '@/engine/gitEngine';
import { createSampleRepo } from '@/engine/repoHelpers';
import { CommitGraphSvg } from '@/components/visualizer/CommitGraphSvg';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

function createActiveConflictState() {
  const base = createSampleRepo('conflict');
  return executeGitCommand(base, 'git merge feature/config').state;
}

export function ConflictLabPage() {
  const [state, setState] = useState(() => createActiveConflictState());
  const conflict = state.mergeState?.conflicts[0] ?? null;
  const [editorText, setEditorText] = useState(state.workingTree['app.ts'] ?? '');
  const [statusMsg, setStatusMsg] = useState(
    '3-way merge halted in `app.ts`. Choose Ours, Theirs, Both, or edit manually to remove all conflict markers.'
  );

  const hasMarkers =
    editorText.includes('<<<<<<<') ||
    editorText.includes('=======') ||
    editorText.includes('>>>>>>>');

  const applyChoice = (text: string) => {
    setEditorText(text);
    setState((s) => ({
      ...s,
      workingTree: { ...s.workingTree, 'app.ts': text },
    }));
  };

  const handleStageAndCommit = () => {
    if (hasMarkers) {
      setStatusMsg('Conflict markers (`<<<<<<<`, `=======`, `>>>>>>>`) still exist in `app.ts`. Remove them first!');
      return;
    }
    const nextState = {
      ...state,
      workingTree: { ...state.workingTree, 'app.ts': editorText },
    };
    const added = executeGitCommand(nextState, 'git add app.ts');
    const committed = executeGitCommand(added.state, 'git commit -m "Merge feature/config resolving port conflict"');
    setState(committed.state);
    setStatusMsg(committed.explanation);
  };

  const resetLab = () => {
    const fresh = createActiveConflictState();
    setState(fresh);
    setEditorText(fresh.workingTree['app.ts'] ?? '');
    setStatusMsg('Reset conflict scenario. Resolve `app.ts` and commit the merge.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Conflict Resolution Lab</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Resolve real <code>&lt;&lt;&lt;&lt;&lt;&lt;&lt;</code>, <code>=======</code>, <code>&gt;&gt;&gt;&gt;&gt;&gt;&gt;</code> 3-way merge conflict markers, stage the resolved file, and finalize the merge commit.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={resetLab}>
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset Conflict
        </Button>
      </div>

      {conflict ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[var(--git-red)]" aria-hidden="true" />
                Compare Incoming vs Current
              </span>
              <Badge tone="red">app.ts</Badge>
            </div>

            <div className="space-y-2 text-xs font-mono">
              <div className="p-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)]">
                <div className="text-[var(--text-muted)] mb-1">Common Ancestor (Base)</div>
                <pre>{conflict.base}</pre>
              </div>
              <div className="p-2.5 rounded-lg border border-[var(--git-blue)]/40 bg-[var(--git-blue-soft)]">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold">Ours ({conflict.oursLabel})</span>
                  <Button size="sm" variant="outline" onClick={() => applyChoice(conflict.ours ?? '')}>
                    Accept Ours
                  </Button>
                </div>
                <pre>{conflict.ours}</pre>
              </div>
              <div className="p-2.5 rounded-lg border border-[var(--git-green)]/40 bg-[var(--git-green-soft)]">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold">Theirs ({conflict.theirsLabel})</span>
                  <Button size="sm" variant="outline" onClick={() => applyChoice(conflict.theirs ?? '')}>
                    Accept Theirs
                  </Button>
                </div>
                <pre>{conflict.theirs}</pre>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  applyChoice(
                    `// Combined configuration\nexport const port = 8080;\nexport const env = "production";\n`
                  )
                }
              >
                Combine Both (port 8080 + production)
              </Button>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Working Tree Editor (`app.ts`)</span>
              <Badge tone={hasMarkers ? 'red' : 'green'}>
                {hasMarkers ? 'Markers Detected' : 'Ready to Stage & Commit'}
              </Badge>
            </div>

            <textarea
              rows={9}
              value={editorText}
              onChange={(e) => applyChoice(e.target.value)}
              aria-label="Conflict resolution editor for app.ts"
              className="w-full p-3 rounded-lg border border-[var(--border-strong)] bg-[#0b0f17] text-slate-200 font-mono text-xs"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button size="sm" variant="primary" disabled={hasMarkers} onClick={handleStageAndCommit}>
                <Check className="w-3.5 h-3.5" aria-hidden="true" /> git add app.ts &amp;&amp; git commit
              </Button>
            </div>

            <p className="text-xs text-[var(--text-secondary)]">{statusMsg}</p>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-xl border border-[var(--git-green)]/50 bg-[var(--git-green-soft)] text-sm flex items-center gap-2">
          <GitMerge className="w-5 h-5 text-[var(--git-green)]" aria-hidden="true" />
          <span>{statusMsg}</span>
        </div>
      )}

      <CommitGraphSvg state={state} height={310} title="Merge Commit Graph" />
    </div>
  );
}
