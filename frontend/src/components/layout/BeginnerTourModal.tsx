import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

const TOUR_STEPS = [
  {
    title: '1. Start with the 3-Stage Architecture',
    route: '/fundamentals',
    cta: 'Open Git Fundamentals',
    description:
      'Every Git command moves snapshots across three zones: Working Directory (disk edits), Staging Area (.git/index), and Local Repository (.git/objects). Watch files move live and test partial hunk staging (`git add -p`).',
  },
  {
    title: '2. Experiment Freely with Files & Hooks',
    route: '/experiments',
    cta: 'Open Files & Experiments Lab',
    description:
      'Create nested files, test `.gitignore` rules live, toggle `.git/hooks` to block secret leaks, inspect SHA-1 blob deduplication, and compare any two commits side-by-side.',
  },
  {
    title: '3. Master Branches, Merging, Rebasing & Team Sync',
    route: '/collaboration',
    cta: 'Open Collaboration Simulator',
    description:
      'Simulate Alice and Bob pushing concurrently to `origin`, resolve 3-way merge conflicts in the Conflict Lab, and visualize interactive rebase (`squash`, `reword`, `drop`).',
  },
  {
    title: '4. Prove Mastery in Practice Arena & Certification Exam',
    route: '/exam',
    cta: 'Open Certification Exam',
    description:
      'Complete 10 graded Practice Arena challenges, 12 Real-World incident scenarios, and earn your printable GITVERSE Mastery Certificate!',
  },
];

interface BeginnerTourModalProps {
  open: boolean;
  onClose: () => void;
}

export function BeginnerTourModal({ open, onClose }: BeginnerTourModalProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const current = TOUR_STEPS[stepIdx];

  return (
    <Modal open={open} onClose={onClose} title="Welcome to GITVERSE — 4-Step Beginner Tour">
      <div className="space-y-4">
        <div className="flex items-center gap-1.5">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setStepIdx(idx)}
              className={`h-2 flex-1 rounded-full cursor-pointer transition-colors ${
                idx <= stepIdx ? 'bg-[var(--git-orange)]' : 'bg-[var(--bg-subtle)]'
              }`}
              aria-label={`Tour step ${idx + 1}`}
            />
          ))}
        </div>

        <div className="space-y-2">
          <Badge tone="orange">
            Step {stepIdx + 1} of {TOUR_STEPS.length}
          </Badge>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Compass className="w-5 h-5 text-[var(--git-orange)]" aria-hidden="true" />
            {current.title}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{current.description}</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-default)]">
          <Link to={current.route} onClick={onClose}>
            <Button size="sm" variant="outline">
              {current.cta} <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Button>
          </Link>

          <div className="flex items-center gap-2">
            {stepIdx > 0 && (
              <Button size="sm" variant="ghost" onClick={() => setStepIdx((i) => i - 1)}>
                Back
              </Button>
            )}
            {stepIdx < TOUR_STEPS.length - 1 ? (
              <Button size="sm" variant="primary" onClick={() => setStepIdx((i) => i + 1)}>
                Next Step <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
            ) : (
              <Button size="sm" variant="success" onClick={onClose}>
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Start Learning
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
