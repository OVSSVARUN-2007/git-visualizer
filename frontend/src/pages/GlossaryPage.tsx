import React, { useState } from 'react';
import { Search, BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { GIT_GLOSSARY } from '@/data/scenariosAndReference';
import { Badge } from '@/components/ui/Badge';

export function GlossaryPage() {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('All');
  const categories = ['All', 'Architecture', 'Objects', 'Branching', 'Remotes', 'Recovery'];

  const entries = GIT_GLOSSARY.filter((g) => {
    if (cat !== 'All' && g.category !== cat) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return g.term.toLowerCase().includes(q) || g.definition.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Git Glossary</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Official Git terminology grounded in `gitglossary(7)`.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter terms..."
            aria-label="Search Git glossary"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                cat === c ? 'bg-[var(--git-orange)] text-white' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {entries.map((entry) => (
          <div key={entry.term} className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-[var(--git-blue)]" aria-hidden="true" />
                {entry.term}
              </h2>
              <Badge tone="neutral">{entry.category}</Badge>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{entry.definition}</p>
            {entry.relatedCommand && (
              <Link
                to={`/commands?cmd=${entry.relatedCommand.split(' ').slice(0, 2).join('-')}`}
                className="inline-block text-[11px] font-mono text-[var(--git-orange)] hover:underline"
              >
                Related: {entry.relatedCommand}
              </Link>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
