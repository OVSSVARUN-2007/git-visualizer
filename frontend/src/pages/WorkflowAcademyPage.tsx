import React, { useState } from 'react';
import { Workflow, CheckCircle2, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';

const WORKFLOWS = [
  {
    id: 'github-flow',
    name: 'GitHub Flow',
    cadence: 'Continuous Deployment (Web / SaaS)',
    branches: ['main (always deployable)', 'feature/*'],
    summary:
      'One perpetual `main` branch. Create short-lived feature branches, open Pull Requests, pass CI + review, merge to `main`, and deploy immediately.',
    pros: ['Simple mental model', 'Fast feedback cycles', 'Zero merge debt'],
    cons: ['Requires strong automated CI & feature flags'],
  },
  {
    id: 'git-flow',
    name: 'Git Flow',
    cadence: 'Versioned Release Trains (Desktop / Mobile / SDKs)',
    branches: ['main (tagged releases)', 'develop', 'feature/*', 'release/*', 'hotfix/*'],
    summary:
      'Separates production history (`main`) from ongoing integration (`develop`), staging release candidates on `release/*` and emergency patches on `hotfix/*`.',
    pros: ['Supports multiple parallel production versions', 'Formal release stabilization phase'],
    cons: ['Heavier ceremony and merge overhead for SaaS teams'],
  },
  {
    id: 'trunk-based',
    name: 'Trunk-Based Development',
    cadence: 'High-Velocity CI/CD',
    branches: ['main (trunk)', 'short-lived (<24h) branches'],
    summary:
      'Developers integrate small, tested changes into `main` at least daily behind feature toggles, avoiding long-lived divergence and painful merge conflicts.',
    pros: ['Minimal merge conflicts', 'True continuous integration'],
    cons: ['Requires mature feature-flagging and test discipline'],
  },
];

const CONVENTIONAL_TYPES = ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'perf', 'ci'];

export function WorkflowAcademyPage() {
  const [selectedId, setSelectedId] = useState('github-flow');
  const [commitType, setCommitType] = useState('feat');
  const [scope, setScope] = useState('auth');
  const [breaking, setBreaking] = useState(false);
  const [subject, setSubject] = useState('add OAuth2 PKCE login flow');

  const active = WORKFLOWS.find((w) => w.id === selectedId) ?? WORKFLOWS[0];
  const formattedCommit = `${commitType}${scope.trim() ? `(${scope.trim()})` : ''}${breaking ? '!' : ''}: ${subject.trim()}`;
  const isValidConventional =
    /^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([a-z0-9-]+\))?!?: .{3,72}$/.test(
      formattedCommit
    );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Git Workflow Academy</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Compare industry branching strategies (GitHub Flow, Git Flow, Trunk-Based Development) and craft valid Conventional Commits.
        </p>
      </div>

      {/* Workflow Selector */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {WORKFLOWS.map((wf) => (
          <button
            key={wf.id}
            type="button"
            onClick={() => setSelectedId(wf.id)}
            className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
              wf.id === active.id
                ? 'border-[var(--git-orange)] bg-[var(--git-orange-soft)]'
                : 'border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-sm flex items-center gap-1.5">
                <Workflow className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
                {wf.name}
              </span>
            </div>
            <div className="text-xs text-[var(--text-secondary)] mt-1">{wf.cadence}</div>
          </button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{active.name} — Architecture &amp; Tradeoffs</CardTitle>
          <Badge tone="blue">{active.cadence}</Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">{active.summary}</p>
          <div className="flex flex-wrap gap-2">
            {active.branches.map((b) => (
              <Badge key={b} tone="orange" className="font-mono">
                {b}
              </Badge>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-[var(--git-green-soft)]">
              <div className="font-semibold text-[var(--git-green)] mb-1">Strengths</div>
              <ul className="list-disc list-inside space-y-1">
                {active.pros.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </div>
            <div className="p-3 rounded-lg bg-[var(--git-yellow-soft)]">
              <div className="font-semibold text-[var(--git-yellow)] mb-1">Tradeoffs</div>
              <ul className="list-disc list-inside space-y-1">
                {active.cons.map((c) => <li key={c}>{c}</li>)}
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Interactive Conventional Commits Builder */}
      <Card>
        <CardHeader>
          <CardTitle>Conventional Commits &amp; SemVer Builder</CardTitle>
          <Badge tone={isValidConventional ? 'green' : 'red'}>
            {isValidConventional ? (
              <span className="inline-flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Valid Spec</span>
            ) : (
              <span className="inline-flex items-center gap-1"><XCircle className="w-3 h-3" /> Invalid</span>
            )}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1 block">
              <span className="font-medium">Type</span>
              <select
                value={commitType}
                onChange={(e) => setCommitType(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono"
              >
                {CONVENTIONAL_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="font-medium">Scope (optional)</span>
              <input
                type="text"
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono"
              />
            </label>
            <label className="space-y-1 sm:col-span-2 block">
              <span className="font-medium">Imperative Description</span>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
              />
            </label>
          </div>

          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={breaking} onChange={(e) => setBreaking(e.target.checked)} />
            <span>Breaking API Change (`!` → bumps SemVer MAJOR)</span>
          </label>

          <div className="p-3 rounded-lg bg-[#0b0f17] text-slate-200 font-mono text-xs flex flex-wrap items-center justify-between gap-2">
            <span>git commit -m &quot;{formattedCommit}&quot;</span>
            <Badge tone={breaking ? 'red' : commitType === 'feat' ? 'green' : 'blue'}>
              SemVer Bump: {breaking ? 'MAJOR' : commitType === 'feat' ? 'MINOR' : 'PATCH'}
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
