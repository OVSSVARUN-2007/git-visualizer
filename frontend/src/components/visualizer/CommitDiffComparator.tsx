import React, { useMemo, useState } from 'react';
import { GitCompare, Download, Upload } from 'lucide-react';
import { executeGitCommand } from '@/engine/gitEngine';
import type { GitRepoState } from '@/engine/types';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

interface CommitDiffComparatorProps {
  state: GitRepoState;
  onImportState?: (next: GitRepoState) => void;
}

export function CommitDiffComparator({ state, onImportState }: CommitDiffComparatorProps) {
  const commits = useMemo(
    () =>
      Object.values(state.objects.commits).sort((a, b) =>
        a.timestamp < b.timestamp ? 1 : -1
      ),
    [state.objects.commits]
  );

  const [revA, setRevA] = useState<string>(commits[1]?.id ?? commits[0]?.id ?? '');
  const [revB, setRevB] = useState<string>(commits[0]?.id ?? '');
  const [importMsg, setImportMsg] = useState<string | null>(null);

  const effectiveA = commits.some((c) => c.id === revA) ? revA : (commits[1]?.id ?? commits[0]?.id ?? '');
  const effectiveB = commits.some((c) => c.id === revB) ? revB : (commits[0]?.id ?? '');

  const diffOutput = useMemo(() => {
    if (!effectiveA || !effectiveB) return '';
    const res = executeGitCommand(state, `git diff ${effectiveA}..${effectiveB}`);
    return res.stdout;
  }, [state, effectiveA, effectiveB]);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gitverse-snapshot-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onImportState) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as GitRepoState;
      if (typeof parsed.initialized !== 'boolean' || !parsed.objects?.commits || !parsed.workingTree) {
        setImportMsg('Invalid GITVERSE repository snapshot JSON.');
        return;
      }
      onImportState(parsed);
      setImportMsg(`Imported snapshot (${Object.keys(parsed.objects.commits).length} commits).`);
    } catch {
      setImportMsg('Could not parse JSON file.');
    }
    e.target.value = '';
  };

  return (
    <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitCompare className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
          <h2 className="text-sm font-semibold">Commit-to-Commit Diff &amp; Snapshot Portable Lab</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={handleExport}>
            <Download className="w-3.5 h-3.5" aria-hidden="true" /> Export JSON
          </Button>
          {onImportState && (
            <label className="inline-flex items-center gap-1.5 min-h-8 px-2.5 py-1 text-xs font-medium rounded-md border border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] cursor-pointer">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Import JSON
              <input type="file" accept="application/json" onChange={handleImport} className="sr-only" />
            </label>
          )}
        </div>
      </div>

      {importMsg && <Badge tone="blue">{importMsg}</Badge>}

      {commits.length >= 2 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1 block">
              <span className="font-medium text-[var(--text-secondary)]">Base Commit (A)</span>
              <select
                value={effectiveA}
                onChange={(e) => setRevA(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono"
              >
                {commits.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.shortId} — {c.message}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-medium text-[var(--text-secondary)]">Target Commit (B)</span>
              <select
                value={effectiveB}
                onChange={(e) => setRevB(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono"
              >
                {commits.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.shortId} — {c.message}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="rounded-lg bg-[#0b0f17] p-3 font-mono text-xs max-h-60 overflow-y-auto space-y-0.5">
            {diffOutput ? (
              diffOutput.split('\n').map((line, i) => {
                const cls = line.startsWith('+') && !line.startsWith('+++')
                  ? 'text-emerald-400 bg-emerald-950/30'
                  : line.startsWith('-') && !line.startsWith('---')
                    ? 'text-rose-400 bg-rose-950/30'
                    : line.startsWith('@@')
                      ? 'text-cyan-400'
                      : line.startsWith('diff --git')
                        ? 'text-amber-300 font-semibold pt-1'
                        : 'text-slate-300';
                return (
                  <div key={`${i}-${line}`} className={`px-1 rounded whitespace-pre-wrap break-all ${cls}`}>
                    {line || ' '}
                  </div>
                );
              })
            ) : (
              <div className="text-slate-400">Snapshots of {effectiveA.slice(0, 7)} and {effectiveB.slice(0, 7)} are identical.</div>
            )}
          </div>
        </>
      ) : (
        <p className="text-xs text-[var(--text-secondary)]">
          Create at least 2 commits to compare snapshots side-by-side.
        </p>
      )}
    </div>
  );
}
