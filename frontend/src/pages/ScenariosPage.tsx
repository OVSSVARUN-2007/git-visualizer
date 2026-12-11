import React, { useState } from 'react';
import { LifeBuoy, CheckCircle2, Play, RotateCcw, AlertTriangle } from 'lucide-react';
import { REAL_WORLD_SCENARIOS } from '@/data/scenariosAndReference';
import { executeGitCommand } from '@/engine/gitEngine';
import { createSampleRepo, getCurrentBranch } from '@/engine/repoHelpers';
import { useGitverseStore } from '@/store/useGitverseStore';
import { CommitGraphSvg } from '@/components/visualizer/CommitGraphSvg';
import { GitTerminal } from '@/components/terminal/GitTerminal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

export function ScenariosPage() {
  const [selectedId, setSelectedId] = useState(REAL_WORLD_SCENARIOS[0].id);
  const scenario = REAL_WORLD_SCENARIOS.find((s) => s.id === selectedId) ?? REAL_WORLD_SCENARIOS[0];
  const [mode, setMode] = useState<'guided' | 'practice'>('guided');
  const [simState, setSimState] = useState(() => createSampleRepo(scenario.preset));
  const [checkResult, setCheckResult] = useState<{ passed: boolean; feedback: string } | null>(null);

  const { completedScenarioIds, markScenarioCompleted } = useGitverseStore();

  const selectScenario = (id: string) => {
    const next = REAL_WORLD_SCENARIOS.find((s) => s.id === id) ?? REAL_WORLD_SCENARIOS[0];
    setSelectedId(next.id);
    setSimState(createSampleRepo(next.preset));
    setCheckResult(null);
  };

  const runGuidedStep = (cmd: string) => {
    const res = executeGitCommand(simState, cmd);
    setSimState(res.state);
  };

  const handleValidate = () => {
    const res = scenario.validatePractice(simState);
    setCheckResult(res);
    if (res.passed) markScenarioCompleted(scenario.id);
  };

  const branchLabel =
    getCurrentBranch(simState) ??
    (simState.HEAD.type === 'detached' ? simState.HEAD.commitId.slice(0, 7) : 'unborn');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Real-World Git Scenarios</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            12 realistic engineering rescue situations with Guided Solution Walkthroughs and live Practice Mode.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-[var(--border-strong)] p-0.5 bg-[var(--bg-surface)]">
          <button
            type="button"
            onClick={() => setMode('guided')}
            className={`px-3 py-1 text-xs rounded-md font-medium cursor-pointer ${
              mode === 'guided' ? 'bg-[var(--git-orange)] text-white' : 'text-[var(--text-secondary)]'
            }`}
          >
            Guided Mode
          </button>
          <button
            type="button"
            onClick={() => setMode('practice')}
            className={`px-3 py-1 text-xs rounded-md font-medium cursor-pointer ${
              mode === 'practice' ? 'bg-[var(--git-green)] text-white' : 'text-[var(--text-secondary)]'
            }`}
          >
            Practice Mode
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Scenario list */}
        <div className="lg:col-span-4 space-y-2 max-h-[75vh] overflow-y-auto pr-1">
          {REAL_WORLD_SCENARIOS.map((sc) => {
            const done = completedScenarioIds.includes(sc.id);
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => selectScenario(sc.id)}
                className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                  sc.id === scenario.id
                    ? 'border-[var(--git-orange)] bg-[var(--git-orange-soft)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">{sc.title}</span>
                  {done && <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--git-green)]" aria-hidden="true" />}
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <Badge tone="neutral">{sc.difficulty}</Badge>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Scenario Workspace */}
        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold flex items-center gap-2">
                <LifeBuoy className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
                {scenario.title}
              </h2>
              <Button size="sm" variant="ghost" onClick={() => selectScenario(scenario.id)}>
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset Scenario
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-default)]">
                <div className="font-semibold mb-1">Symptom</div>
                <p className="text-[var(--text-secondary)]">{scenario.symptom}</p>
              </div>
              <div className="p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-default)]">
                <div className="font-semibold mb-1">Root Cause</div>
                <p className="text-[var(--text-secondary)]">{scenario.rootCause}</p>
              </div>
            </div>

            <div className="p-3 rounded-lg border border-[var(--git-yellow)]/40 bg-[var(--git-yellow-soft)] text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-[var(--git-yellow)] mt-0.5" aria-hidden="true" />
              <span>
                <strong>Safety Note:</strong> {scenario.safetyNote}
              </span>
            </div>

            {mode === 'guided' && (
              <div className="space-y-2">
                <div className="text-xs font-semibold">Guided Rescue Steps (click to execute)</div>
                {scenario.guidedSteps.map((gs) => (
                  <div
                    key={gs.command}
                    className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)]/40 text-xs"
                  >
                    <div>
                      <code className="font-mono font-semibold text-[var(--git-orange)]">{gs.command}</code>
                      <div className="text-[var(--text-secondary)] mt-0.5">{gs.explanation}</div>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => runGuidedStep(gs.command)}>
                      <Play className="w-3 h-3" aria-hidden="true" /> Run
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <Button size="sm" variant="primary" onClick={handleValidate}>
                Verify Resolution
              </Button>
              {checkResult && (
                <Badge tone={checkResult.passed ? 'green' : 'red'}>
                  {checkResult.feedback}
                </Badge>
              )}
            </div>
          </div>

          <GitTerminal
            mode="simulation"
            branchLabel={branchLabel}
            onExecuteSimulation={(cmd) => {
              const res = executeGitCommand(simState, cmd);
              setSimState(res.state);
              return res;
            }}
            onReset={() => selectScenario(scenario.id)}
          />

          <CommitGraphSvg state={simState} height={270} compact title="Scenario Graph" />
        </div>
      </div>
    </div>
  );
}
