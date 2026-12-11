import React from 'react';
import { Crosshair, ThumbsUp, ThumbsDown, RotateCcw, Play } from 'lucide-react';
import type { GitRepoState } from '@/engine/types';
import type { SampleRepoPreset } from '@/engine/repoHelpers';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface BisectLabPanelProps {
  state: GitRepoState;
  onRunCommand: (cmd: string) => void;
  onResetPreset: (preset: SampleRepoPreset) => void;
}

export function BisectLabPanel({ state, onRunCommand, onResetPreset }: BisectLabPanelProps) {
  const bisect = state.bisectState;
  const calcCode = state.workingTree['calc.ts'];
  const hasBug = Boolean(calcCode && calcCode.includes('BUG'));

  const startGuidedBisect = () => {
    onResetPreset('bisect');
    onRunCommand('git bisect start');
    onRunCommand('git bisect bad HEAD');
    onRunCommand('git bisect good HEAD~4');
  };

  return (
    <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Crosshair className="w-4 h-4 text-[var(--git-red)]" aria-hidden="true" />
          <h2 className="text-sm font-semibold">Visual <code>git bisect</code> Regression Hunter</h2>
          {bisect?.active && (
            <Badge tone={bisect.culpritId ? 'red' : 'yellow'}>
              {bisect.culpritId
                ? `Culprit: ${bisect.culpritId.slice(0, 7)}`
                : `${bisect.candidates.length} candidates`}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {!bisect?.active ? (
            <Button size="sm" variant="primary" onClick={startGuidedBisect}>
              <Play className="w-3.5 h-3.5" aria-hidden="true" /> Launch 6-Commit Bisect Lab
            </Button>
          ) : (
            <>
              <Button
                size="sm"
                variant="success"
                disabled={Boolean(bisect.culpritId)}
                onClick={() => onRunCommand('git bisect good')}
              >
                <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" /> Mark Good
              </Button>
              <Button
                size="sm"
                variant="danger"
                disabled={Boolean(bisect.culpritId)}
                onClick={() => onRunCommand('git bisect bad')}
              >
                <ThumbsDown className="w-3.5 h-3.5" aria-hidden="true" /> Mark Bad
              </Button>
              <Button size="sm" variant="outline" onClick={() => onRunCommand('git bisect reset')}>
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> git bisect reset
              </Button>
            </>
          )}
        </div>
      </div>

      {bisect?.active ? (
        <div className="p-3 rounded-lg bg-[#0b0f17] text-slate-200 text-xs font-mono space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span>
              Checked-out test commit: <strong className="text-[var(--git-yellow)]">{bisect.currentId?.slice(0, 7) ?? '—'}</strong>
            </span>
            {calcCode ? (
              <Badge tone={hasBug ? 'red' : 'green'}>
                {hasBug ? 'Test Result: FAIL (calc.ts has BUG)' : 'Test Result: PASS'}
              </Badge>
            ) : (
              <Badge tone="neutral">calc.ts absent (pre-feature)</Badge>
            )}
          </div>
          {calcCode && <pre className="text-[11px] text-slate-300 overflow-x-auto">{calcCode}</pre>}
          {bisect.culpritId && (
            <div className="text-emerald-400 font-semibold pt-1">
              Isolated first bad commit: {bisect.culpritId.slice(0, 7)} — {state.objects.commits[bisect.culpritId]?.message}
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-[var(--text-secondary)]">
          Launch the 6-commit Bisect Lab to watch binary search mark commits as <code>GOOD</code>, <code>BAD</code>, and narrow down the exact regression commit on the DAG.
        </p>
      )}
    </div>
  );
}
