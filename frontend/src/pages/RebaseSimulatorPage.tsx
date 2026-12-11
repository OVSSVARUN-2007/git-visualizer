import React, { useMemo, useState } from 'react';
import { ArrowUp, ArrowDown, Play, RotateCcw, AlertTriangle } from 'lucide-react';
import { createSampleRepo, findMergeBase, getAncestors } from '@/engine/repoHelpers';
import { executeGitCommand, startRebaseExecution } from '@/engine/gitEngine';
import type { GitCommit, RebaseAction, RebaseTodoItem } from '@/engine/types';
import { CommitGraphSvg } from '@/components/visualizer/CommitGraphSvg';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

function buildInitialTodo(state: ReturnType<typeof createSampleRepo>): RebaseTodoItem[] {
  const featId = state.branches['feature/auth'];
  const mainId = state.branches['main'];
  if (!featId || !mainId) return [];
  const baseId = findMergeBase(state, featId, mainId);
  const baseAnc = baseId ? getAncestors(state, baseId) : new Set<string>();
  const chain: GitCommit[] = [];
  let curr: string | undefined = featId;
  while (curr && !baseAnc.has(curr)) {
    const c: GitCommit | undefined = state.objects.commits[curr];
    if (!c) break;
    chain.unshift(c);
    curr = c.parents[0];
  }
  return chain.map((c) => ({ action: 'pick', commitId: c.id, message: c.message }));
}

export function RebaseSimulatorPage() {
  const originalState = useMemo(() => createSampleRepo('rebase'), []);
  const [afterState, setAfterState] = useState(() => createSampleRepo('rebase'));
  const [todo, setTodo] = useState<RebaseTodoItem[]>(() => buildInitialTodo(originalState));
  const [summary, setSummary] = useState('Edit the interactive rebase plan below and execute to replay commits onto `main`.');

  const moveItem = (idx: number, dir: -1 | 1) => {
    const next = [...todo];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setTodo(next);
  };

  const updateAction = (idx: number, action: RebaseAction) => {
    const next = [...todo];
    next[idx] = { ...next[idx], action };
    setTodo(next);
  };

  const updateMessage = (idx: number, message: string) => {
    const next = [...todo];
    next[idx] = { ...next[idx], message };
    setTodo(next);
  };

  const handleRunInteractive = () => {
    const fresh = createSampleRepo('rebase');
    const res = startRebaseExecution(fresh, fresh.branches['main'], 'main', todo);
    setAfterState(res.state);
    setSummary(`${res.stdout || res.stderr}\n→ ${res.explanation}`);
  };

  const handleStandardRebase = () => {
    const fresh = createSampleRepo('rebase');
    const res = executeGitCommand(fresh, 'git rebase main');
    setAfterState(res.state);
    setSummary(`${res.stdout}\n→ ${res.explanation}`);
  };

  const handleReset = () => {
    setAfterState(createSampleRepo('rebase'));
    setTodo(buildInitialTodo(originalState));
    setSummary('Reset rebase simulator.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Rebase Simulator</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Compare original vs replayed history, customize interactive rebase actions (`pick`, `reword`, `squash`, `fixup`, `drop`), and observe new commit hashes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={handleStandardRebase}>
            <Play className="w-3.5 h-3.5" aria-hidden="true" /> Standard Rebase
          </Button>
          <Button size="sm" variant="outline" onClick={handleReset}>
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset
          </Button>
        </div>
      </div>

      {/* Golden rule warning */}
      <div className="p-3.5 rounded-xl border border-[var(--git-red)]/45 bg-[var(--git-red-soft)] text-xs flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 shrink-0 text-[var(--git-red)] mt-0.5" aria-hidden="true" />
        <div>
          <strong className="text-[var(--git-red)]">Golden Rule of Rebasing:</strong> Rebase rewrites commit IDs (SHA-1) and parent pointers. Never rebase commits that have already been pushed to shared public branches!
        </div>
      </div>

      {/* Interactive Rebase Todo Editor */}
      <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold">Interactive Rebase Plan (`git rebase -i main`)</h2>
            <Badge tone="orange">{todo.length} commits</Badge>
          </div>
          <Button size="sm" variant="primary" onClick={handleRunInteractive}>
            <Play className="w-3.5 h-3.5" aria-hidden="true" /> Execute Interactive Rebase
          </Button>
        </div>

        <div className="space-y-2">
          {todo.map((item, idx) => (
            <div
              key={item.commitId}
              className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] text-xs"
            >
              <div className="flex items-center gap-1">
                <Button size="sm" variant="ghost" onClick={() => moveItem(idx, -1)} aria-label="Move commit up">
                  <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => moveItem(idx, 1)} aria-label="Move commit down">
                  <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
              </div>

              <select
                value={item.action}
                onChange={(e) => updateAction(idx, e.target.value as RebaseAction)}
                aria-label={`Action for ${item.commitId.slice(0, 7)}`}
                className="px-2 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] font-mono"
              >
                <option value="pick">pick</option>
                <option value="reword">reword</option>
                <option value="squash" disabled={idx === 0}>squash</option>
                <option value="fixup" disabled={idx === 0}>fixup</option>
                <option value="drop">drop</option>
              </select>

              <code className="font-mono text-[var(--git-orange)]">{item.commitId.slice(0, 7)}</code>

              <input
                type="text"
                value={item.message}
                disabled={item.action === 'drop' || item.action === 'fixup'}
                onChange={(e) => updateMessage(idx, e.target.value)}
                aria-label={`Commit message for ${item.commitId.slice(0, 7)}`}
                className="flex-1 min-w-[200px] px-2.5 py-1 rounded border border-[var(--border-default)] bg-[var(--bg-surface)] font-mono text-xs disabled:opacity-50"
              />
            </div>
          ))}
        </div>

        <div className="p-2.5 rounded-lg bg-[var(--bg-elevated)]/60 text-xs text-[var(--text-secondary)] whitespace-pre-line">
          {summary}
        </div>
      </div>

      {/* Side-by-side Before vs After DAGs */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <CommitGraphSvg state={originalState} height={310} compact title="Before Rebase (Original History)" />
        <CommitGraphSvg state={afterState} height={310} compact title="After Rebase (Transformed Replay)" />
      </div>
    </div>
  );
}
