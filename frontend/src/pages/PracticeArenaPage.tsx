import React, { useState } from 'react';
import { CheckCircle2, HelpCircle, Play, RotateCcw, Eye } from 'lucide-react';
import { PRACTICE_CHALLENGES } from '@/data/challenges';
import type { DifficultyLevel } from '@/data/types';
import { executeGitCommand } from '@/engine/gitEngine';
import { createSampleRepo, getCurrentBranch } from '@/engine/repoHelpers';
import { useGitverseStore } from '@/store/useGitverseStore';
import { CommitGraphSvg } from '@/components/visualizer/CommitGraphSvg';
import { GitTerminal } from '@/components/terminal/GitTerminal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

export function PracticeArenaPage() {
  const [filterDiff, setFilterDiff] = useState<'all' | DifficultyLevel>('all');
  const [selectedId, setSelectedId] = useState(PRACTICE_CHALLENGES[0].id);
  const challenge = PRACTICE_CHALLENGES.find((c) => c.id === selectedId) ?? PRACTICE_CHALLENGES[0];

  const [arenaState, setArenaState] = useState(() => createSampleRepo(challenge.preset));
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [revealedHints, setRevealedHints] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [validationMsg, setValidationMsg] = useState<{ passed: boolean; feedback: string } | null>(null);

  const { completedChallengeIds, markChallengeCompleted } = useGitverseStore();

  const selectChallenge = (id: string) => {
    const next = PRACTICE_CHALLENGES.find((c) => c.id === id) ?? PRACTICE_CHALLENGES[0];
    setSelectedId(next.id);
    setArenaState(createSampleRepo(next.preset));
    setCmdHistory([]);
    setRevealedHints(0);
    setShowSolution(false);
    setValidationMsg(null);
  };

  const handleExec = (cmd: string) => {
    const res = executeGitCommand(arenaState, cmd);
    setArenaState(res.state);
    setCmdHistory((h) => [...h, cmd]);
    return res;
  };

  const handleValidate = () => {
    const result = challenge.validate(arenaState, cmdHistory);
    setValidationMsg(result);
    if (result.passed) {
      markChallengeCompleted(challenge.id, challenge.xp);
    }
  };

  const visibleChallenges = PRACTICE_CHALLENGES.filter(
    (c) => filterDiff === 'all' || c.difficulty === filterDiff
  );

  const branchLabel =
    getCurrentBranch(arenaState) ??
    (arenaState.HEAD.type === 'detached' ? arenaState.HEAD.commitId.slice(0, 7) : 'unborn');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Practice Arena</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Solve graded hands-on Git challenges from Beginner to Expert. Complete objectives without revealing solutions immediately.
          </p>
        </div>
        <select
          value={filterDiff}
          onChange={(e) => setFilterDiff(e.target.value as 'all' | DifficultyLevel)}
          aria-label="Filter challenges by difficulty"
          className="px-3 py-1.5 text-xs rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]"
        >
          <option value="all">All Difficulties</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
          <option value="expert">Expert</option>
        </select>
      </div>

      {/* Challenge Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {visibleChallenges.map((ch) => {
          const done = completedChallengeIds.includes(ch.id);
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => selectChallenge(ch.id)}
              className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                ch.id === challenge.id
                  ? 'border-[var(--git-orange)] bg-[var(--git-orange-soft)]'
                  : 'border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <Badge tone="neutral">{ch.difficulty}</Badge>
                {done ? (
                  <CheckCircle2 className="w-4 h-4 text-[var(--git-green)]" aria-hidden="true" />
                ) : (
                  <span className="text-[11px] font-mono text-[var(--git-orange)]">+{ch.xp} XP</span>
                )}
              </div>
              <div className="text-xs font-semibold mt-1.5">{ch.title}</div>
            </button>
          );
        })}
      </div>

      {/* Challenge Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">{challenge.title}</h2>
            <Badge tone="orange">+{challenge.xp} XP</Badge>
          </div>
          <div className="space-y-2 text-xs">
            <div>
              <strong className="text-[var(--text-primary)]">Scenario: </strong>
              <span className="text-[var(--text-secondary)]">{challenge.scenario}</span>
            </div>
            <div>
              <strong className="text-[var(--text-primary)]">Objective: </strong>
              <span className="text-[var(--text-secondary)]">{challenge.objective}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold">Instructions</div>
            <ol className="list-decimal list-inside text-xs text-[var(--text-secondary)] space-y-1">
              {challenge.instructions.map((ins) => (
                <li key={ins}>{ins}</li>
              ))}
            </ol>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" onClick={handleValidate}>
              <Play className="w-3.5 h-3.5" aria-hidden="true" /> Validate Solution
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={revealedHints >= challenge.hints.length}
              onClick={() => setRevealedHints((h) => Math.min(challenge.hints.length, h + 1))}
            >
              <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" /> Hint ({revealedHints}/{challenge.hints.length})
            </Button>
            <Button size="sm" variant="ghost" onClick={() => selectChallenge(challenge.id)}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset
            </Button>
          </div>

          {revealedHints > 0 && (
            <div className="p-3 rounded-lg bg-[var(--git-yellow-soft)] border border-[var(--git-yellow)]/40 text-xs space-y-1">
              {challenge.hints.slice(0, revealedHints).map((h, i) => (
                <div key={h}>Hint {i + 1}: {h}</div>
              ))}
            </div>
          )}

          {validationMsg && (
            <div
              className={`p-3 rounded-lg border text-xs ${
                validationMsg.passed
                  ? 'border-[var(--git-green)] bg-[var(--git-green-soft)]'
                  : 'border-[var(--git-red)] bg-[var(--git-red-soft)]'
              }`}
            >
              <div className="font-semibold">{validationMsg.passed ? 'Challenge Passed!' : 'Not quite yet'}</div>
              <div className="mt-0.5">{validationMsg.feedback}</div>
              {validationMsg.passed && (
                <div className="mt-1.5 text-[var(--text-secondary)]">{challenge.explanation}</div>
              )}
            </div>
          )}

          {/* Progressive disclosure: solution hidden by default */}
          <div className="pt-2 border-t border-[var(--border-default)]">
            <button
              type="button"
              onClick={() => setShowSolution((s) => !s)}
              className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              {showSolution ? 'Hide Reference Solution' : 'Reveal Reference Solution'}
            </button>
            {showSolution && (
              <pre className="mt-2 p-2.5 rounded-lg bg-[#0b0f17] text-slate-200 text-xs font-mono">
                {challenge.solutionCommands.join('\n')}
              </pre>
            )}
          </div>
        </div>

        <div className="xl:col-span-7 space-y-4">
          <GitTerminal
            mode="simulation"
            branchLabel={branchLabel}
            onExecuteSimulation={handleExec}
            onReset={() => selectChallenge(challenge.id)}
          />
          <CommitGraphSvg state={arenaState} height={270} compact title="Challenge Live Graph" />
        </div>
      </div>
    </div>
  );
}
