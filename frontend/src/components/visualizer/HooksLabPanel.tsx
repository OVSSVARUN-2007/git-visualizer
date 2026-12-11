import React from 'react';
import { ShieldCheck, Play } from 'lucide-react';
import type { GitHooksConfig, GitRepoState } from '@/engine/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface HooksLabPanelProps {
  state: GitRepoState;
  onToggleHook: (key: keyof GitHooksConfig, enabled: boolean) => void;
  onRunCommand: (cmd: string) => void;
}

const HOOK_OPTIONS: {
  key: keyof GitHooksConfig;
  hookFile: string;
  label: string;
  description: string;
}[] = [
  {
    key: 'preCommitSecretCheck',
    hookFile: '.git/hooks/pre-commit',
    label: 'Block Secret Leaks (API_KEY= / SECRET_KEY=)',
    description: 'Scans staged Index files before commit and aborts if secret patterns appear.',
  },
  {
    key: 'preCommitNoTodo',
    hookFile: '.git/hooks/pre-commit',
    label: 'Block TODO / FIXME Markers',
    description: 'Prevents committing unresolved TODO/FIXME comments.',
  },
  {
    key: 'commitMsgConventional',
    hookFile: '.git/hooks/commit-msg',
    label: 'Enforce Conventional Commits',
    description: 'Rejects commit messages not matching `feat:|fix:|docs:|chore:...`.',
  },
  {
    key: 'prePushProtectMain',
    hookFile: '.git/hooks/pre-push',
    label: 'Protect `main` from Direct Push',
    description: 'Blocks `git push origin main`, enforcing feature-branch PR workflows.',
  },
];

export function HooksLabPanel({ state, onToggleHook, onRunCommand }: HooksLabPanelProps) {
  const activeCount = Object.values(state.hooks ?? {}).filter(Boolean).length;

  return (
    <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--git-green)]" aria-hidden="true" />
          <h2 className="text-sm font-semibold">Live <code>.git/hooks</code> Simulator</h2>
          <Badge tone={activeCount > 0 ? 'green' : 'neutral'}>{activeCount} active</Badge>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              onToggleHook('preCommitSecretCheck', true);
              onRunCommand('echo "API_KEY=sk-test-123" > secrets.env');
              onRunCommand('git add secrets.env');
              onRunCommand('git commit -m "chore: test secret hook"');
            }}
          >
            <Play className="w-3 h-3 text-[var(--git-red)]" aria-hidden="true" /> Test Secret Block
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              onToggleHook('commitMsgConventional', true);
              onRunCommand('echo "ok" >> README.md');
              onRunCommand('git add README.md');
              onRunCommand('git commit -m "bad message"');
            }}
          >
            <Play className="w-3 h-3 text-[var(--git-yellow)]" aria-hidden="true" /> Test commit-msg Hook
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {HOOK_OPTIONS.map((opt) => {
          const enabled = Boolean(state.hooks?.[opt.key]);
          return (
            <label
              key={opt.key}
              className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 cursor-pointer transition-colors ${
                enabled
                  ? 'border-[var(--git-green)]/50 bg-[var(--git-green-soft)]'
                  : 'border-[var(--border-default)] bg-[var(--bg-canvas)]'
              }`}
            >
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => onToggleHook(opt.key, e.target.checked)}
                className="mt-0.5"
              />
              <div className="min-w-0">
                <div className="font-semibold">{opt.label}</div>
                <code className="text-[10px] font-mono text-[var(--git-orange)]">{opt.hookFile}</code>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{opt.description}</p>
              </div>
            </label>
          );
        })}
      </div>
    </div>
  );
}
