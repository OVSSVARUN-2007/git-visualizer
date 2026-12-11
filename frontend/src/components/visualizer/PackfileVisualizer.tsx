import React, { useMemo, useState } from 'react';
import { PackageCheck, ArchiveRestore, Trash2 } from 'lucide-react';
import { executeGitCommand } from '@/engine/gitEngine';
import { getReachableCommitIds } from '@/engine/repoHelpers';
import type { GitRepoState } from '@/engine/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface PackfileVisualizerProps {
  state: GitRepoState;
  onRunCommand: (cmd: string) => void;
}

export function PackfileVisualizer({ state, onRunCommand }: PackfileVisualizerProps) {
  const [packed, setPacked] = useState(false);

  const stats = useMemo(() => {
    const reachable = getReachableCommitIds(state);
    const blobs = Object.values(state.objects.blobs);
    const trees = Object.values(state.objects.trees);
    const commits = Object.values(state.objects.commits);

    const looseBytes =
      blobs.reduce((acc, b) => acc + Math.max(32, b.size + 18), 0) +
      trees.reduce((acc, t) => acc + t.entries.length * 42 + 20, 0) +
      commits.reduce((acc, c) => acc + 180 + c.message.length, 0);

    const deltaRows = blobs.map((b, idx) => {
      const packedSize = idx === 0 ? Math.max(18, Math.round(b.size * 0.65)) : Math.max(12, Math.round(b.size * 0.28));
      return {
        id: b.id.slice(0, 7),
        type: 'blob' as const,
        looseSize: b.size,
        packedSize,
        deltaBase: idx > 0 ? blobs[0].id.slice(0, 7) : null,
      };
    });

    const packedBytes = deltaRows.reduce((a, r) => a + r.packedSize, 0) + trees.length * 24 + commits.length * 64;
    const danglingCount = commits.filter((c) => !reachable.has(c.id)).length;

    return {
      totalObjects: blobs.length + trees.length + commits.length,
      looseBytes,
      packedBytes,
      savingsPct: looseBytes > 0 ? Math.max(0, Math.round(((looseBytes - packedBytes) / looseBytes) * 100)) : 0,
      deltaRows,
      danglingCount,
    };
  }, [state]);

  return (
    <section className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PackageCheck className="w-4 h-4 text-[var(--git-purple)]" aria-hidden="true" />
          <h2 className="text-base font-bold">Loose Objects vs Packfile Delta Compression (<code>.pack</code> / <code>.idx</code>)</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              onRunCommand('git gc');
              setPacked(true);
            }}
          >
            <ArchiveRestore className="w-3.5 h-3.5" aria-hidden="true" /> Run git gc
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => {
              onRunCommand('git gc --prune=now');
              setPacked(true);
            }}
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> git gc --prune=now
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)]">
          <div className="text-[var(--text-muted)]">Objects in Database</div>
          <div className="text-lg font-bold font-mono mt-0.5">{stats.totalObjects}</div>
        </div>
        <div className="p-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)]">
          <div className="text-[var(--text-muted)]">Unpacked Loose Size</div>
          <div className="text-lg font-bold font-mono mt-0.5">{stats.looseBytes} B</div>
        </div>
        <div className="p-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)]">
          <div className="text-[var(--text-muted)]">Delta Packfile Size</div>
          <div className="text-lg font-bold font-mono text-[var(--git-green)] mt-0.5">
            {stats.packedBytes} B ({stats.savingsPct}% saved)
          </div>
        </div>
        <div className="p-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)]">
          <div className="text-[var(--text-muted)]">Unreachable Commits</div>
          <div className="text-lg font-bold font-mono text-[var(--git-yellow)] mt-0.5">{stats.danglingCount}</div>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs">
        <Badge tone={packed ? 'green' : 'yellow'}>
          {packed ? 'Packed into .git/objects/pack/pack-demo.pack + .idx' : 'Currently stored as loose .git/objects/xx/yyyy...'}
        </Badge>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs font-mono border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-default)] text-left text-[var(--text-secondary)]">
              <th scope="col" className="py-2 pr-3">Blob SHA</th>
              <th scope="col" className="py-2 pr-3">Loose Size</th>
              <th scope="col" className="py-2 pr-3">Packed Delta Size</th>
              <th scope="col" className="py-2">Storage Strategy</th>
            </tr>
          </thead>
          <tbody>
            {stats.deltaRows.slice(0, 8).map((row) => (
              <tr key={row.id} className="border-b border-[var(--border-default)]/50">
                <td className="py-1.5 pr-3 text-[var(--git-purple)]">{row.id}</td>
                <td className="py-1.5 pr-3">{row.looseSize} B</td>
                <td className="py-1.5 pr-3 text-[var(--git-green)]">{row.packedSize} B</td>
                <td className="py-1.5 text-[var(--text-secondary)]">
                  {row.deltaBase ? `delta against base ${row.deltaBase}` : 'full zlib base object'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
