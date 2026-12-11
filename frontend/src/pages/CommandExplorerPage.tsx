import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Copy, Check, AlertTriangle, Play } from 'lucide-react';
import { ALL_GIT_COMMANDS, getCommandById } from '@/data/commands';
import type { CommandCategory, CommandKind, DifficultyLevel } from '@/data/types';
import { useGitverseStore } from '@/store/useGitverseStore';
import { executeGitCommand } from '@/engine/gitEngine';
import { createSampleRepo } from '@/engine/repoHelpers';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';

const CATEGORIES: Array<'All' | CommandCategory> = [
  'All',
  'Local repository',
  'Remote repository',
  'Branching',
  'History',
  'Recovery',
  'Internals',
  'Configuration',
  'Security',
];

const DIFFICULTIES: Array<'All' | DifficultyLevel> = [
  'All',
  'beginner',
  'intermediate',
  'advanced',
  'expert',
];

export function CommandExplorerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | CommandCategory>('All');
  const [difficulty, setDifficulty] = useState<'All' | DifficultyLevel>('All');
  const [kindFilter, setKindFilter] = useState<'all' | CommandKind>('all');
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [tryOutput, setTryOutput] = useState<string | null>(null);

  const { markCommandStudied } = useGitverseStore();

  const selectedId = searchParams.get('cmd') ?? ALL_GIT_COMMANDS[0].id;
  const selected = getCommandById(selectedId) ?? ALL_GIT_COMMANDS[0];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_GIT_COMMANDS.filter((c) => {
      if (category !== 'All' && c.category !== category) return false;
      if (difficulty !== 'All' && c.difficulty !== difficulty) return false;
      if (kindFilter !== 'all' && c.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.purpose.toLowerCase().includes(q) ||
        c.detailedExplanation.toLowerCase().includes(q)
      );
    });
  }, [query, category, difficulty, kindFilter]);

  const handleSelect = (id: string) => {
    setSearchParams({ cmd: id });
    markCommandStudied(id);
    setTryOutput(null);
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCmd(text);
      setTimeout(() => setCopiedCmd(null), 1500);
    } catch {
      // Ignore clipboard failures in headless env
    }
  };

  const runExerciseDemo = () => {
    const sim = createSampleRepo(selected.practicalExercise.preset);
    const res = executeGitCommand(sim, selected.practicalExercise.starterCommand);
    setTryOutput(
      `$ ${selected.practicalExercise.starterCommand}\n${res.stdout || res.stderr || '(completed)'}\n\n→ ${res.explanation}`
    );
    markCommandStudied(selected.id);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Git Command Explorer</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Comprehensive official Porcelain &amp; Plumbing command reference with syntax, options, internals, expected outputs, and interactive exercises.
        </p>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search commands (e.g. rebase, cat-file, bisect, reflog)..."
              aria-label="Search Git commands"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            />
          </div>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as 'All' | DifficultyLevel)}
            aria-label="Filter by difficulty"
            className="px-3 py-2 text-xs rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
          >
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                Difficulty: {d}
              </option>
            ))}
          </select>
          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as 'all' | CommandKind)}
            aria-label="Filter by command type"
            className="px-3 py-2 text-xs rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
          >
            <option value="all">Porcelain &amp; Plumbing</option>
            <option value="porcelain">Porcelain only</option>
            <option value="plumbing">Plumbing only</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                category === cat
                  ? 'bg-[var(--git-orange)] text-white'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Master-Detail View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Command Cards List */}
        <div className="lg:col-span-4 space-y-2 max-h-[75vh] overflow-y-auto pr-1">
          {filtered.map((cmd) => (
            <button
              key={cmd.id}
              type="button"
              onClick={() => handleSelect(cmd.id)}
              className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                cmd.id === selected.id
                  ? 'border-[var(--git-orange)] bg-[var(--git-orange-soft)]'
                  : 'border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold text-sm">{cmd.name}</span>
                <Badge tone={cmd.kind === 'plumbing' ? 'purple' : 'blue'}>{cmd.kind}</Badge>
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">{cmd.purpose}</p>
              <div className="flex items-center gap-1.5 mt-2">
                <Badge tone="neutral">{cmd.category}</Badge>
                <Badge tone="neutral">{cmd.difficulty}</Badge>
              </div>
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="p-6 text-center text-xs text-[var(--text-secondary)] border border-dashed border-[var(--border-strong)] rounded-xl">
              No commands match your filter.
            </div>
          )}
        </div>

        {/* Command Detail Page */}
        <Card className="lg:col-span-8">
          <CardContent className="p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-default)] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-2xl font-bold font-mono">{selected.name}</h2>
                  <Badge tone={selected.kind === 'plumbing' ? 'purple' : 'blue'}>{selected.kind}</Badge>
                  <Badge tone="orange">{selected.category}</Badge>
                  <Badge tone="neutral">{selected.difficulty}</Badge>
                </div>
                <p className="text-sm text-[var(--text-secondary)] mt-1">{selected.purpose}</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => handleCopy(selected.name)}>
                {copiedCmd === selected.name ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                Copy
              </Button>
            </div>

            {selected.safetyWarning && (
              <div className="p-3.5 rounded-xl border border-[var(--git-red)]/50 bg-[var(--git-red-soft)] text-xs flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 text-[var(--git-red)] mt-0.5" aria-hidden="true" />
                <div>
                  <strong className="text-[var(--git-red)]">Safety Warning:</strong> {selected.safetyWarning}
                </div>
              </div>
            )}

            <section className="space-y-1.5">
              <h3 className="text-sm font-semibold">Detailed Explanation</h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{selected.detailedExplanation}</p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-semibold">Complete Syntax</h3>
              <pre className="p-3 rounded-lg bg-[#0b0f17] text-slate-200 text-xs font-mono overflow-x-auto">
                {selected.syntax}
              </pre>
            </section>

            {selected.options.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-sm font-semibold">Options &amp; Flags</h3>
                <div className="space-y-1.5">
                  {selected.options.map((opt) => (
                    <div
                      key={opt.flag}
                      className="p-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)]/40 text-xs flex flex-col sm:flex-row sm:items-baseline gap-2"
                    >
                      <code className="font-mono font-semibold text-[var(--git-orange)] shrink-0">{opt.flag}</code>
                      <span className="text-[var(--text-secondary)]">{opt.description}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {selected.parameters.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-sm font-semibold">Parameters</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selected.parameters.map((p) => (
                    <div key={p.name} className="p-2.5 rounded-lg border border-[var(--border-default)] text-xs">
                      <code className="font-mono font-semibold text-[var(--git-blue)]">{p.name}</code>
                      <p className="text-[var(--text-secondary)] mt-0.5">{p.description}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold">Examples &amp; Expected Output</h3>
              {selected.examples.map((ex) => (
                <div key={ex.command} className="p-3.5 rounded-xl border border-[var(--border-default)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone="neutral">{ex.level}</Badge>
                      <span className="text-xs font-medium">{ex.description}</span>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => handleCopy(ex.command)}>
                      {copiedCmd === ex.command ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </Button>
                  </div>
                  <pre className="p-2.5 rounded-lg bg-[#0b0f17] text-slate-200 text-xs font-mono overflow-x-auto">
                    $ {ex.command}
                    {ex.expectedOutput ? `\n${ex.expectedOutput}` : ''}
                  </pre>
                  <p className="text-xs text-[var(--text-secondary)]">{ex.outputExplanation}</p>
                </div>
              ))}
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-semibold">Internal Git Behavior</h3>
              <p className="text-xs text-[var(--text-secondary)] p-3 rounded-lg bg-[var(--bg-elevated)]/50 border border-[var(--border-default)]">
                {selected.internalBehavior}
              </p>
            </section>

            {selected.commonErrors.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-sm font-semibold">Common Errors &amp; Troubleshooting</h3>
                {selected.commonErrors.map((ce) => (
                  <div key={ce.error} className="p-3 rounded-lg border border-[var(--border-default)] text-xs space-y-1">
                    <div className="font-mono text-[var(--git-red)]">{ce.error}</div>
                    <div className="text-[var(--text-secondary)]">Fix: {ce.fix}</div>
                  </div>
                ))}
              </section>
            )}

            {/* Practical Exercise */}
            <section className="p-4 rounded-xl border border-[var(--git-orange)]/40 bg-[var(--git-orange-soft)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">Interactive Exercise</h3>
                  <p className="text-xs text-[var(--text-secondary)]">{selected.practicalExercise.prompt}</p>
                </div>
                <Button size="sm" variant="primary" onClick={runExerciseDemo}>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  Run `{selected.practicalExercise.starterCommand}`
                </Button>
              </div>
              {tryOutput && (
                <pre className="p-3 rounded-lg bg-[#0b0f17] text-slate-200 text-xs font-mono overflow-x-auto">
                  {tryOutput}
                </pre>
              )}
            </section>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <span className="text-xs text-[var(--text-secondary)]">Related:</span>
              {selected.relatedCommands.map((rel) => {
                const target = getCommandById(rel.replace(/\s+/g, '-'));
                return (
                  <button
                    key={rel}
                    type="button"
                    onClick={() => target && handleSelect(target.id)}
                    className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-xs font-mono text-[var(--git-blue)] hover:underline cursor-pointer"
                  >
                    {rel}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
