import React, { useMemo, useState } from 'react';
import { Scissors, Check, SkipForward } from 'lucide-react';
import type { GitRepoState } from '@/engine/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface DiffHunk {
  id: number;
  startIdx: number;
  endIdx: number;
  oldLines: string[];
  newLines: string[];
}

function buildLineHunks(oldText: string, newText: string): DiffHunk[] {
  const oldArr = oldText.split('\n');
  const newArr = newText.split('\n');
  const maxLen = Math.max(oldArr.length, newArr.length);
  const hunks: DiffHunk[] = [];
  let inHunk = false;
  let start = 0;

  for (let i = 0; i <= maxLen; i++) {
    const differs = i < maxLen && oldArr[i] !== newArr[i];
    if (differs && !inHunk) {
      inHunk = true;
      start = i;
    } else if (!differs && inHunk) {
      hunks.push({
        id: hunks.length + 1,
        startIdx: start,
        endIdx: i,
        oldLines: oldArr.slice(start, i),
        newLines: newArr.slice(start, i),
      });
      inHunk = false;
    }
  }
  return hunks;
}

interface PatchStagingPanelProps {
  state: GitRepoState;
  onStagePartial: (path: string, indexContent: string, description: string) => void;
  onEditFile?: (path: string, content: string) => void;
}

export function PatchStagingPanel({ state, onStagePartial, onEditFile }: PatchStagingPanelProps) {
  const modifiedFiles = useMemo(() => {
    return Object.keys(state.workingTree)
      .filter((p) => p in state.index && state.index[p] !== state.workingTree[p])
      .sort();
  }, [state.index, state.workingTree]);

  const [selectedPath, setSelectedPath] = useState<string>(modifiedFiles[0] ?? '');
  const activePath = modifiedFiles.includes(selectedPath) ? selectedPath : modifiedFiles[0] ?? '';

  const hunks = useMemo(() => {
    if (!activePath) return [];
    return buildLineHunks(state.index[activePath] ?? '', state.workingTree[activePath] ?? '');
  }, [activePath, state.index, state.workingTree]);

  const stageSingleHunk = (hunk: DiffHunk) => {
    const oldArr = (state.index[activePath] ?? '').split('\n');
    const newArr = (state.workingTree[activePath] ?? '').split('\n');
    const merged = [
      ...oldArr.slice(0, hunk.startIdx),
      ...newArr.slice(hunk.startIdx, hunk.endIdx),
      ...oldArr.slice(hunk.endIdx),
    ].join('\n');
    onStagePartial(activePath, merged, `Staged hunk #${hunk.id} (${hunk.newLines.length} lines) of ${activePath}`);
  };

  const setupMultiHunkDemo = () => {
    const target = 'README.md';
    const base = state.index[target] ?? '# GitVerse App\nLine 2\nLine 3\n';
    const lines = base.split('\n');
    const demoText = [
      `${lines[0] || '# GitVerse App'} (Hunk 1: header updated)`,
      ...lines.slice(1, Math.max(2, lines.length - 1)),
      '// Hunk 2: trailing footer edit',
      '',
    ].join('\n');
    onEditFile?.(target, demoText);
    setSelectedPath(target);
  };

  return (
    <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Scissors className="w-4 h-4 text-[var(--git-yellow)]" aria-hidden="true" />
          <h2 className="text-sm font-semibold">Interactive Partial Hunk Staging (<code>git add -p</code>)</h2>
        </div>
        <Button size="sm" variant="outline" onClick={setupMultiHunkDemo}>
          Create Multi-Hunk Demo Edit
        </Button>
      </div>

      {modifiedFiles.length === 0 ? (
        <p className="text-xs text-[var(--text-secondary)]">
          No tracked files currently have unstaged Working Directory changes. Click <strong>Create Multi-Hunk Demo Edit</strong> or edit a tracked file to split hunks selectively.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span>Modified tracked file:</span>
            {modifiedFiles.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setSelectedPath(f)}
                className={`px-2.5 py-1 rounded-md font-mono border cursor-pointer ${
                  f === activePath
                    ? 'border-[var(--git-yellow)] bg-[var(--git-yellow-soft)] text-[var(--git-yellow)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-canvas)]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {hunks.map((h) => (
              <div
                key={h.id}
                className="rounded-lg border border-[var(--border-default)] bg-[#0b0f17] p-3 font-mono text-xs space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="yellow">
                    Hunk #{h.id} (lines {h.startIdx + 1}–{h.endIdx})
                  </Badge>
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" variant="success" onClick={() => stageSingleHunk(h)}>
                      <Check className="w-3 h-3" aria-hidden="true" /> Stage this hunk (y)
                    </Button>
                    <Badge tone="neutral">
                      <SkipForward className="w-3 h-3" aria-hidden="true" /> leave others unstaged
                    </Badge>
                  </div>
                </div>
                <div className="space-y-0.5 overflow-x-auto">
                  {h.oldLines.map((line, i) => (
                    <div key={`o-${i}`} className="text-rose-400">
                      - {line}
                    </div>
                  ))}
                  {h.newLines.map((line, i) => (
                    <div key={`n-${i}`} className="text-emerald-400">
                      + {line}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
