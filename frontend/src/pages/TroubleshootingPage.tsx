import React, { useState } from 'react';
import { Search, Wrench, CheckCircle2, AlertOctagon } from 'lucide-react';
import { TROUBLESHOOTING_ITEMS } from '@/data/scenariosAndReference';
import { Badge } from '@/components/ui/Badge';

export function TroubleshootingPage() {
  const [query, setQuery] = useState('');
  const items = TROUBLESHOOTING_ITEMS.filter(
    (t) =>
      !query.trim() ||
      t.title.toLowerCase().includes(query.toLowerCase()) ||
      t.errorPattern.toLowerCase().includes(query.toLowerCase()) ||
      t.cause.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Git Troubleshooting</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Diagnose common Git errors, understand root causes, and apply safe non-destructive fixes.
        </p>
      </div>

      <div className="relative max-w-xl">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Paste a Git error message (e.g. detached HEAD, non-fast-forward)..."
          aria-label="Search Git errors"
          className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {items.map((item) => (
          <article
            key={item.id}
            className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-base font-semibold flex items-center gap-2">
                <Wrench className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
                {item.title}
              </h2>
              <Badge tone="red">Diagnostic</Badge>
            </div>
            <pre className="p-2.5 rounded-lg bg-[#0b0f17] text-red-300 text-xs font-mono overflow-x-auto">
              {item.errorPattern}
            </pre>
            <p className="text-xs text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)]">Cause:</strong> {item.cause}
            </p>
            <div className="p-3 rounded-lg bg-[var(--git-green-soft)] text-xs space-y-1">
              <div className="font-semibold text-[var(--git-green)] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Safe Recovery Steps
              </div>
              <ol className="list-decimal list-inside font-mono space-y-0.5">
                {item.safeFix.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </div>
            <div className="p-2.5 rounded-lg bg-[var(--git-red-soft)] text-xs flex items-start gap-2">
              <AlertOctagon className="w-4 h-4 shrink-0 text-[var(--git-red)] mt-0.5" aria-hidden="true" />
              <span>
                <strong>Avoid:</strong> {item.avoid}
              </span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
