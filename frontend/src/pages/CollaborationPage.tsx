import React, { useState } from 'react';
import { GitPullRequest, ShieldCheck, CheckCircle2, RotateCcw, ArrowRight } from 'lucide-react';
import { executeGitCommand } from '@/engine/gitEngine';
import { createSampleRepo } from '@/engine/repoHelpers';
import { CommitGraphSvg } from '@/components/visualizer/CommitGraphSvg';
import { MultiDevRemoteLab } from '@/components/visualizer/MultiDevRemoteLab';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

const COLLAB_STEPS = [
  { id: 0, label: '1. Fork & Add Upstream', cmd: 'git remote add upstream https://github.com/org/canonical.git', desc: 'Link `origin` (your fork) and `upstream` (canonical repository).' },
  { id: 1, label: '2. Create Topic Branch', cmd: 'git switch -c feat/pr-demo', desc: 'Isolate your contribution off `main`.' },
  { id: 2, label: '3. Commit Contribution', cmd: 'git commit --allow-empty -m "feat: improve docs"', desc: 'Record atomic commit on your feature branch.' },
  { id: 3, label: '4. Push to Origin', cmd: 'git push -u origin feat/pr-demo', desc: 'Upload your branch to your remote fork.' },
  { id: 4, label: '5. Open PR & Review', cmd: 'git fetch origin', desc: 'GitHub creates a Pull Request comparing `feat/pr-demo` against `main` with CI & branch protection checks.' },
  { id: 5, label: '6. Merge Protected PR', cmd: 'git switch main', desc: 'Maintainer approves and merges PR cleanly into `main`.' },
];

export function CollaborationPage() {
  const [state, setState] = useState(() => createSampleRepo('basic'));
  const [step, setStep] = useState(0);
  const [prApproved, setPrApproved] = useState(false);

  const runNextStep = () => {
    if (step >= COLLAB_STEPS.length) return;
    const current = COLLAB_STEPS[step];
    let nextState = state;
    if (step === 2) {
      nextState = executeGitCommand(nextState, 'echo "PR contribution" > CONTRIB.md').state;
      nextState = executeGitCommand(nextState, 'git add CONTRIB.md').state;
      nextState = executeGitCommand(nextState, 'git commit -m "feat: add contribution docs"').state;
    } else if (step === 5) {
      nextState = executeGitCommand(nextState, 'git switch main').state;
      nextState = executeGitCommand(nextState, 'git merge --no-ff feat/pr-demo').state;
      setPrApproved(true);
    } else {
      nextState = executeGitCommand(nextState, current.cmd).state;
    }
    setState(nextState);
    setStep((s) => s + 1);
  };

  const reset = () => {
    setState(createSampleRepo('basic'));
    setStep(0);
    setPrApproved(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">GitHub Collaboration Simulator</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Walk through a realistic Fork → Branch → Push → Pull Request → Code Review → Branch Protection merge workflow.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={reset}>
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Restart Flow
        </Button>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {COLLAB_STEPS.map((st, idx) => {
          const done = idx < step;
          const active = idx === step;
          return (
            <div
              key={st.id}
              className={`p-3 rounded-xl border text-xs space-y-1 ${
                done
                  ? 'border-[var(--git-green)]/50 bg-[var(--git-green-soft)]'
                  : active
                    ? 'border-[var(--git-orange)] bg-[var(--git-orange-soft)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-surface)] opacity-70'
              }`}
            >
              <div className="font-semibold flex items-center justify-between gap-1">
                <span>{st.label}</span>
                {done && <CheckCircle2 className="w-3.5 h-3.5 text-[var(--git-green)]" aria-hidden="true" />}
              </div>
              <p className="text-[11px] text-[var(--text-secondary)]">{st.desc}</p>
            </div>
          );
        })}
      </div>

      {/* PR & Branch Protection Panel */}
      <div className="p-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <GitPullRequest className="w-4 h-4 text-[var(--git-purple)]" aria-hidden="true" />
            <span className="text-sm font-semibold">
              {step < COLLAB_STEPS.length
                ? `Next: ${COLLAB_STEPS[step].label}`
                : 'Pull Request Merged into Protected `main`'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge tone={step >= 4 ? 'green' : 'neutral'}>
              <ShieldCheck className="w-3 h-3" aria-hidden="true" /> CI Checks: {step >= 4 ? 'Passed' : 'Pending'}
            </Badge>
            <Badge tone={prApproved ? 'green' : 'yellow'}>
              Reviewer Approval: {prApproved ? 'Approved & Merged' : 'Awaiting Merge'}
            </Badge>
          </div>
        </div>
        <Button size="sm" variant="primary" disabled={step >= COLLAB_STEPS.length} onClick={runNextStep}>
          Execute Step <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Button>
      </div>

      <CommitGraphSvg state={state} height={340} title="Collaborative Fork & PR Topology" />

      <MultiDevRemoteLab />
    </div>
  );
}
