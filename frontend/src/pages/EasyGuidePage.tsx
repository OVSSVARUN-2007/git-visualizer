import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  FolderOpen,
  Package,
  GitBranch,
  History,
  Sparkles,
  Play,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import { executeGitCommand } from '@/engine/gitEngine';
import { createSampleRepo } from '@/engine/repoHelpers';
import { CommitGraphSvg } from '@/components/visualizer/CommitGraphSvg';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';

const ANALOGIES = [
  {
    icon: FolderOpen,
    tone: 'orange' as const,
    gitTerm: 'Working Directory',
    everydayTitle: '1. Your Messy Desk',
    plainEnglish:
      'These are the normal files on your computer right now. You can edit, delete, or experiment freely—nothing is saved in Git history yet.',
  },
  {
    icon: Package,
    tone: 'yellow' as const,
    gitTerm: 'Staging Area (git add)',
    everydayTitle: '2. The Packing Box',
    plainEnglish:
      'Before taking a save-point, you put ONLY the files you want to save into the Packing Box using `git add`. Anything left on your desk stays out of the snapshot.',
  },
  {
    icon: Camera,
    tone: 'green' as const,
    gitTerm: 'Commit (git commit)',
    everydayTitle: '3. A Photo Snapshot',
    plainEnglish:
      'When you run `git commit`, Git takes a permanent photo of everything inside the Packing Box and gives it a unique ID so you can always travel back to it later.',
  },
  {
    icon: GitBranch,
    tone: 'blue' as const,
    gitTerm: 'Branch (git switch -c)',
    everydayTitle: '4. A Safe Copy / Parallel Timeline',
    plainEnglish:
      'Want to try a risky idea without breaking the working code? Create a branch! It lets you work in a separate timeline, then merge it back when it works.',
  },
  {
    icon: History,
    tone: 'purple' as const,
    gitTerm: 'Reflog & Revert',
    everydayTitle: '5. Your Undo Safety Net',
    plainEnglish:
      'Made a mistake? `git revert` creates a safe undo commit, and `git reflog` is a hidden history log that helps rescue commits even after a reset.',
  },
];

const DAILY_COMMANDS = [
  { cmd: 'git status', meaning: 'Ask Git: "What changed on my desk vs in my box?"' },
  { cmd: 'git add .', meaning: 'Put all my edited files into the Packing Box.' },
  { cmd: 'git commit -m "save login"', meaning: 'Take a permanent photo with a short note.' },
  { cmd: 'git switch -c new-idea', meaning: 'Start a safe parallel branch named `new-idea`.' },
  { cmd: 'git merge new-idea', meaning: 'Bring `new-idea` changes back into `main`.' },
  { cmd: 'git pull / git push', meaning: 'Download teammates’ photos / upload mine to GitHub.' },
];

export function EasyGuidePage() {
  const [demoState, setDemoState] = useState(() => createSampleRepo('empty'));
  const [step, setStep] = useState(0);
  const [note, setNote] = useState('Click Step 1 below to see Git work without memorizing anything!');

  const runStoryStep = (nextStep: number, cmd: string, plainNote: string) => {
    const res = executeGitCommand(demoState, cmd);
    setDemoState(res.state);
    setStep(nextStep);
    setNote(plainNote);
  };

  const resetStory = () => {
    setDemoState(createSampleRepo('empty'));
    setStep(0);
    setNote('Reset! Click Step 1 to walk through the story again.');
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="rounded-2xl border border-[var(--git-orange)]/40 bg-[var(--git-orange-soft)] p-6 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="orange">Zero-Jargon Beginner Guide</Badge>
          <Badge tone="green">Takes 3 Minutes</Badge>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          Understand Git in Plain English
        </h1>
        <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
          Think of Git like a video-game save system for your code: you put finished edits in a box, snap a photo (commit), and can create parallel timelines (branches) anytime.
        </p>
      </div>

      {/* 5 Everyday Analogies */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {ANALOGIES.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.gitTerm}>
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm flex items-center gap-2">
                    <Icon className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
                    {item.everydayTitle}
                  </span>
                  <Badge tone={item.tone} className="font-mono text-[10px]">
                    {item.gitTerm}
                  </Badge>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {item.plainEnglish}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Interactive 4-Button Story Demo */}
      <section className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
            Try the 4-Step Story Right Here
          </h2>
          <Button size="sm" variant="ghost" onClick={resetStory}>
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Restart Story
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={step === 1 ? 'primary' : 'secondary'}
            onClick={() =>
              runStoryStep(
                1,
                'git add README.md',
                'Step 1 done: We put README.md into the Packing Box (`git add README.md`). No photo taken yet!'
              )
            }
          >
            <Play className="w-3 h-3" aria-hidden="true" /> 1. Put file in Box (git add)
          </Button>
          <Button
            size="sm"
            variant={step === 2 ? 'primary' : 'secondary'}
            onClick={() =>
              runStoryStep(
                2,
                'git commit -m "First save point"',
                'Step 2 done: Photo taken (`git commit`)! Look at the first circle on the graph below.'
              )
            }
          >
            <Play className="w-3 h-3" aria-hidden="true" /> 2. Take Photo (git commit)
          </Button>
          <Button
            size="sm"
            variant={step === 3 ? 'primary' : 'secondary'}
            onClick={() =>
              runStoryStep(
                3,
                'git switch -c experiment',
                'Step 3 done: Created a safe copy timeline named `experiment` (`git switch -c experiment`).'
              )
            }
          >
            <Play className="w-3 h-3" aria-hidden="true" /> 3. Try Safe Copy (git switch -c)
          </Button>
          <Button
            size="sm"
            variant={step === 4 ? 'primary' : 'secondary'}
            onClick={() => {
              const s1 = executeGitCommand(demoState, 'echo "new idea!" > idea.txt');
              const s2 = executeGitCommand(s1.state, 'git add idea.txt');
              const s3 = executeGitCommand(s2.state, 'git commit -m "My cool idea"');
              setDemoState(s3.state);
              setStep(4);
              setNote('Step 4 done: Saved `idea.txt` on the `experiment` branch without touching `main`!');
            }}
          >
            <Play className="w-3 h-3" aria-hidden="true" /> 4. Save Idea on Branch
          </Button>
        </div>

        <div className="p-3 rounded-lg bg-[var(--bg-elevated)]/60 border border-[var(--border-default)] text-xs font-medium">
          {note}
        </div>

        <CommitGraphSvg state={demoState} height={260} compact title="Your Live Story Graph" />
      </section>

      {/* 6 Commands That Cover 90% of Everyday Work */}
      <section className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="text-base font-bold">The Only 6 Commands You Need to Start</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {DAILY_COMMANDS.map((item) => (
            <div
              key={item.cmd}
              className="p-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] text-xs space-y-1"
            >
              <code className="font-mono font-bold text-[var(--git-orange)]">{item.cmd}</code>
              <p className="text-[var(--text-secondary)]">{item.meaning}</p>
            </div>
          ))}
        </div>

        <div className="pt-2 flex flex-wrap gap-2">
          <Link to="/fundamentals">
            <Button variant="primary" size="sm">
              Try 3-Stage Boxes Lab <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Button>
          </Link>
          <Link to="/experiments">
            <Button variant="outline" size="sm">
              Play in Files &amp; Experiments Studio <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
