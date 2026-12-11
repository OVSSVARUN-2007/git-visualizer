import React, { useMemo, useState } from 'react';
import {
  FlaskConical,
  FilePlus2,
  Trash2,
  FileCode2,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  ArrowRight,
  Undo2,
  Filter,
} from 'lucide-react';
import { useGitverseStore } from '@/store/useGitverseStore';
import { gitBlobHash } from '@/engine/hash';
import { getCurrentBranch, getFileStatuses, matchGitignoreRule, type SampleRepoPreset } from '@/engine/repoHelpers';
import { CommitGraphSvg } from '@/components/visualizer/CommitGraphSvg';
import { CommitDiffComparator } from '@/components/visualizer/CommitDiffComparator';
import { PatchStagingPanel } from '@/components/visualizer/PatchStagingPanel';
import { HooksLabPanel } from '@/components/visualizer/HooksLabPanel';
import { BisectLabPanel } from '@/components/visualizer/BisectLabPanel';
import { GitTerminal } from '@/components/terminal/GitTerminal';
import { RealSandboxFileDrawer } from '@/components/terminal/RealSandboxFileDrawer';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

interface ExperimentTemplate {
  id: string;
  title: string;
  badge: string;
  preset: SampleRepoPreset;
  summary: string;
  steps: string[];
}

const EXPERIMENT_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'exp-gitignore',
    title: '1. .gitignore Pattern & Negation Lab',
    badge: 'Files',
    preset: 'basic',
    summary: 'See how `.gitignore` filters untracked files in `git status` and `git add .` while `!important.log` negates a glob.',
    steps: [
      'echo "*.log\ndist/\n.env\n!important.log" > .gitignore',
      'echo "secret=123" > .env',
      'echo "noise" > debug.log',
      'echo "keep me" > important.log',
      'git check-ignore debug.log',
      'git status',
    ],
  },
  {
    id: 'exp-blob-dedup',
    title: '2. Content-Addressable Blob Deduplication',
    badge: 'Internals',
    preset: 'basic',
    summary: 'Create two differently named files with identical bytes and prove Git stores only ONE shared Blob SHA-1.',
    steps: [
      'echo "shared content" > copy-a.txt',
      'echo "shared content" > copy-b.txt',
      'git hash-object copy-a.txt',
      'git hash-object copy-b.txt',
      'git add .',
      'git commit -m "demo: identical blobs"',
      'git ls-tree HEAD',
    ],
  },
  {
    id: 'exp-reset-modes',
    title: '3. Soft vs Mixed vs Hard Reset & Reflog Rescue',
    badge: 'Recovery',
    preset: 'branched',
    summary: 'Undo a commit with `--soft` (keeps Index), test `--hard`, and rescue via `git reflog`.',
    steps: [
      'git reset --soft HEAD~1',
      'git status',
      'git reflog',
      'git reset --hard HEAD@{1}',
    ],
  },
  {
    id: 'exp-merge-noff',
    title: '4. No-Fast-Forward Merge Topology',
    badge: 'Branching',
    preset: 'branched',
    summary: 'Merge `feature/auth` into `main` with `--no-ff` to preserve the feature bubble and 2-parent merge commit.',
    steps: [
      'git merge --no-ff feature/auth',
      'git log --oneline --graph --all',
    ],
  },
  {
    id: 'exp-cherry-revert',
    title: '5. Cherry-Pick + Safe Public Revert',
    badge: 'History',
    preset: 'branched',
    summary: 'Copy `feature/auth` tip onto `main`, inspect the diff, then safely invert it with `git revert HEAD`.',
    steps: [
      'git cherry-pick feature/auth',
      'git revert HEAD',
      'git log --oneline',
    ],
  },
  {
    id: 'exp-stash-untracked',
    title: '6. Stash Stack with Untracked Files (-u)',
    badge: 'Workflow',
    preset: 'basic',
    summary: 'Create both a modified tracked file and a brand-new untracked file, stash both with `-u`, and restore.',
    steps: [
      'echo "draft" >> README.md',
      'echo "scratch" > notes.txt',
      'git stash push -u -m "wip + untracked"',
      'git stash list',
      'git stash pop',
    ],
  },
];

export function ExperimentsLabPage() {
  const {
    repoState,
    repoSnapshots,
    terminalMode,
    setTerminalMode,
    runCommand,
    undoLastCommand,
    resetRepo,
    editWorkingFile,
    deleteWorkingFile,
    stagePartialFile,
    setHookRule,
    importRepoState,
    commandHistory,
  } = useGitverseStore();

  const files = useMemo(() => Object.keys(repoState.workingTree).sort(), [repoState.workingTree]);
  const [selectedFile, setSelectedFile] = useState<string>(files[0] ?? 'README.md');
  const [newFilePath, setNewFilePath] = useState('');
  const [renameTarget, setRenameTarget] = useState('');
  const [testIgnorePath, setTestIgnorePath] = useState('dist/bundle.js');
  const [activeExpId, setActiveExpId] = useState(EXPERIMENT_TEMPLATES[0].id);

  const activeFile = selectedFile in repoState.workingTree ? selectedFile : files[0] ?? '';
  const activeContent = activeFile ? repoState.workingTree[activeFile] ?? '' : '';
  const activeBlob = activeFile ? gitBlobHash(activeContent) : null;

  const statuses = useMemo(() => getFileStatuses(repoState), [repoState]);
  const statusMap = useMemo(() => new Map(statuses.map((s) => [s.path, s])), [statuses]);

  const branchLabel =
    getCurrentBranch(repoState) ??
    (repoState.HEAD.type === 'detached' ? repoState.HEAD.commitId.slice(0, 7) : 'unborn');

  const activeExperiment =
    EXPERIMENT_TEMPLATES.find((e) => e.id === activeExpId) ?? EXPERIMENT_TEMPLATES[0];

  const handleCreateFile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newFilePath.trim().replace(/^\/+/, '');
    if (!cleaned) return;
    editWorkingFile(cleaned, `// File: ${cleaned}\n`);
    setSelectedFile(cleaned);
    setNewFilePath('');
  };

  const handleRenameFile = (e: React.FormEvent) => {
    e.preventDefault();
    const dst = renameTarget.trim().replace(/^\/+/, '');
    if (!activeFile || !dst || dst === activeFile) return;
    if (activeFile in repoState.index) {
      runCommand(`git mv ${activeFile} ${dst}`);
    } else {
      const content = repoState.workingTree[activeFile] ?? '';
      deleteWorkingFile(activeFile);
      editWorkingFile(dst, content);
    }
    setSelectedFile(dst);
    setRenameTarget('');
  };

  const runFullExperiment = (exp: ExperimentTemplate) => {
    resetRepo(exp.preset);
    for (const cmd of exp.steps) {
      useGitverseStore.getState().runCommand(cmd);
    }
    const updatedFiles = Object.keys(useGitverseStore.getState().repoState.workingTree).sort();
    if (updatedFiles[0]) setSelectedFile(updatedFiles[0]);
  };

  const ignoreMatch = matchGitignoreRule(repoState, testIgnorePath.trim());

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <FlaskConical className="w-6 h-6 text-[var(--git-orange)]" aria-hidden="true" />
            Files &amp; Git Command Experiments Studio
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Create &amp; edit multi-file trees, test <code>.gitignore</code> rules, inspect live Blob SHA-1s, run Git command experiments, and compare any two commits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={repoSnapshots.length === 0}
            onClick={undoLastCommand}
          >
            <Undo2 className="w-3.5 h-3.5" aria-hidden="true" /> Undo ({repoSnapshots.length})
          </Button>
          <Button size="sm" variant="outline" onClick={() => resetRepo('basic')}>
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset Lab
          </Button>
        </div>
      </div>

      {/* Section 1: Interactive Multi-File Workspace + Live Code Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* File Tree */}
        <section
          aria-label="Workspace file tree"
          className="lg:col-span-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Workspace Files ({files.length})</h2>
            <Badge tone="blue">{branchLabel}</Badge>
          </div>

          <form onSubmit={handleCreateFile} className="flex gap-2">
            <input
              type="text"
              value={newFilePath}
              onChange={(e) => setNewFilePath(e.target.value)}
              placeholder="src/utils.ts or .gitignore"
              aria-label="New file path"
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
            />
            <Button type="submit" size="sm" variant="primary">
              <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" /> Create
            </Button>
          </form>

          <ul className="space-y-1.5 flex-1 max-h-72 overflow-y-auto pr-1">
            {files.map((file) => {
              const st = statusMap.get(file);
              const ignored = !st && !(file in repoState.index) && matchGitignoreRule(repoState, file);
              const active = file === activeFile;

              return (
                <li key={file} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedFile(file)}
                    className={`flex-1 min-w-0 text-left px-2.5 py-2 rounded-lg border text-xs font-mono flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      active
                        ? 'border-[var(--git-orange)] bg-[var(--git-orange-soft)]'
                        : 'border-[var(--border-default)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <span className="truncate flex items-center gap-1.5">
                      <FileCode2 className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                      {file}
                    </span>
                    {ignored ? (
                      <Badge tone="neutral">ignored</Badge>
                    ) : st?.category === 'untracked' ? (
                      <Badge tone="red">U</Badge>
                    ) : st?.workingStatus === 'M' ? (
                      <Badge tone="yellow">M</Badge>
                    ) : st?.indexStatus === 'A' || st?.indexStatus === 'M' ? (
                      <Badge tone="green">staged</Badge>
                    ) : (
                      <Badge tone="green">clean</Badge>
                    )}
                  </button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete ${file}`}
                    onClick={() => deleteWorkingFile(file)}
                  >
                    <Trash2 className="w-3.5 h-3.5 text-[var(--git-red)]" aria-hidden="true" />
                  </Button>
                </li>
              );
            })}
          </ul>

          {/* .gitignore live path tester */}
          <div className="pt-3 border-t border-[var(--border-default)] space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <Filter className="w-3.5 h-3.5 text-[var(--git-purple)]" aria-hidden="true" />
              Live <code>.gitignore</code> Pattern Tester
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={testIgnorePath}
                onChange={(e) => setTestIgnorePath(e.target.value)}
                aria-label="Test path against .gitignore"
                className="flex-1 min-w-0 px-2.5 py-1 text-xs font-mono rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
              />
              <Badge tone={ignoreMatch ? 'yellow' : 'green'}>
                {ignoreMatch ? `Ignored (${ignoreMatch.rule})` : 'Tracked/Allowed'}
              </Badge>
            </div>
          </div>
        </section>

        {/* Live Code Editor & Staging Controls */}
        <section
          aria-label="File editor and blob inspector"
          className="lg:col-span-8 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 flex flex-col gap-3"
        >
          {activeFile ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold">{activeFile}</span>
                  {activeBlob && (
                    <>
                      <Badge tone="purple" className="font-mono">
                        SHA-1: {activeBlob.id.slice(0, 12)}…
                      </Badge>
                      <Badge tone="neutral" className="font-mono">
                        {activeBlob.size} B
                      </Badge>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button size="sm" variant="primary" onClick={() => runCommand(`git add ${activeFile}`)}>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" /> git add
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => runCommand(`git restore --staged ${activeFile}`)}>
                    Unstage
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => runCommand(`git hash-object -w ${activeFile}`)}>
                    hash-object -w
                  </Button>
                </div>
              </div>

              <textarea
                rows={10}
                value={activeContent}
                onChange={(e) => editWorkingFile(activeFile, e.target.value)}
                aria-label={`Code editor for ${activeFile}`}
                className="w-full p-3 rounded-lg border border-[var(--border-strong)] bg-[#0b0f17] text-slate-100 font-mono text-xs leading-relaxed"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <form onSubmit={handleRenameFile} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={renameTarget}
                    onChange={(e) => setRenameTarget(e.target.value)}
                    placeholder="Rename / move to..."
                    aria-label="Rename active file"
                    className="px-2.5 py-1 text-xs font-mono rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                  />
                  <Button type="submit" size="sm" variant="secondary">
                    git mv
                  </Button>
                </form>

                <Button
                  size="sm"
                  variant="success"
                  onClick={() => runCommand(`git commit -m "chore: update ${activeFile}"`)}
                >
                  Quick Commit Staged
                </Button>
              </div>
            </>
          ) : (
            <p className="text-xs text-[var(--text-secondary)]">Create or select a file on the left to edit it.</p>
          )}
        </section>
      </div>

      {/* Section 2: Guided Git Command Experiments */}
      <section className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
            <h2 className="text-base font-bold">Git Command Experiments</h2>
          </div>
          <Button size="sm" variant="primary" onClick={() => runFullExperiment(activeExperiment)}>
            <Play className="w-3.5 h-3.5" aria-hidden="true" /> Run Complete Experiment
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {EXPERIMENT_TEMPLATES.map((exp) => (
            <button
              key={exp.id}
              type="button"
              onClick={() => setActiveExpId(exp.id)}
              className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                exp.id === activeExperiment.id
                  ? 'border-[var(--git-orange)] bg-[var(--git-orange-soft)]'
                  : 'border-[var(--border-default)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">{exp.title}</span>
                <Badge tone="blue">{exp.badge}</Badge>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-1 line-clamp-2">{exp.summary}</p>
            </button>
          ))}
        </div>

        <div className="p-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)]/40 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold">{activeExperiment.title} — Step-by-Step Commands</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => resetRepo(activeExperiment.preset)}
            >
              Load Preset ({activeExperiment.preset})
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {activeExperiment.steps.map((stepCmd) => (
              <Button
                key={stepCmd}
                size="sm"
                variant="secondary"
                className="font-mono text-[11px]"
                onClick={() => runCommand(stepCmd)}
              >
                <Play className="w-3 h-3 text-[var(--git-orange)]" aria-hidden="true" />
                {stepCmd}
              </Button>
            ))}
          </div>
        </div>
      </section>

      {/* Section 3: Synchronized Terminal + Live Graph + Experiment Journal */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-6 space-y-4">
          <GitTerminal
            mode={terminalMode}
            onModeChange={setTerminalMode}
            branchLabel={branchLabel}
            onExecuteSimulation={runCommand}
            onReset={() => resetRepo('basic')}
          />

          {commandHistory.length > 0 && (
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Experiment Command Journal ({commandHistory.length})
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {commandHistory.slice(0, 8).map((entry) => (
                  <div
                    key={entry.id}
                    className="p-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] text-xs flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <code className="font-mono font-semibold text-[var(--git-orange)]">{entry.command}</code>
                      <div className="text-[11px] text-[var(--text-secondary)] truncate">{entry.explanation}</div>
                    </div>
                    <Badge tone={entry.ok ? 'green' : 'red'}>{entry.ok ? 'OK' : 'ERR'}</Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="xl:col-span-6 space-y-4">
          <CommitGraphSvg state={repoState} height={330} title="Live Experiment Commit DAG" />
          <CommitDiffComparator state={repoState} onImportState={importRepoState} />
        </div>
      </div>

      {terminalMode === 'real' && <RealSandboxFileDrawer />}

      <PatchStagingPanel
        state={repoState}
        onStagePartial={stagePartialFile}
        onEditFile={editWorkingFile}
      />

      <HooksLabPanel
        state={repoState}
        onToggleHook={setHookRule}
        onRunCommand={(cmd) => runCommand(cmd)}
      />

      <BisectLabPanel
        state={repoState}
        onRunCommand={(cmd) => runCommand(cmd)}
        onResetPreset={(p) => resetRepo(p)}
      />

      {/* Safety reminder */}
      <div className="p-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs text-[var(--text-secondary)] flex items-center gap-2">
        <ShieldAlert className="w-4 h-4 text-[var(--git-blue)] shrink-0" aria-hidden="true" />
        <span>
          Experiments run safely in Simulation Mode by default. Switch the terminal to <strong>Real Sandbox</strong> at any time to execute against real Git on the backend.
        </span>
      </div>
    </div>
  );
}
