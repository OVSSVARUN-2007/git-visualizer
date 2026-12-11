import React, { useEffect, useState } from 'react';
import { Award, Clock, CheckCircle2, Play, RotateCcw, Printer } from 'lucide-react';
import { executeGitCommand } from '@/engine/gitEngine';
import { createSampleRepo, getReachableCommitIds } from '@/engine/repoHelpers';
import { useGitverseStore } from '@/store/useGitverseStore';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';

const THEORY_QUESTIONS = [
  {
    id: 'ex-1',
    tier: 'Foundations',
    question: 'Which object type stores filenames and Unix file modes in `.git/objects`?',
    options: ['Blob', 'Tree', 'Commit', 'HEAD'],
    correctIndex: 1,
  },
  {
    id: 'ex-2',
    tier: 'Branching & Merge',
    question: 'When does `git merge feature` perform a fast-forward instead of creating a 2-parent merge commit?',
    options: [
      'Whenever `--no-ff` is passed',
      'When the current branch tip is a direct ancestor of `feature`',
      'Whenever `feature` has merge conflicts',
    ],
    correctIndex: 1,
  },
  {
    id: 'ex-3',
    tier: 'Rebasing',
    question: 'Why must you NEVER rebase commits already pushed to a shared `main` branch?',
    options: [
      'Rebase deletes all files in Working Directory',
      'Rebase generates new SHA-1 hashes and rewrites parent pointers, breaking collaborators’ histories',
      'Rebase only works on bare repositories',
    ],
    correctIndex: 1,
  },
  {
    id: 'ex-4',
    tier: 'Remotes',
    question: 'Why is `git push --force-with-lease` safer than `git push --force`?',
    options: [
      'It merges remote changes automatically',
      'It aborts if the remote branch changed since your last `git fetch`',
      'It runs `git gc` on the remote first',
    ],
    correctIndex: 1,
  },
  {
    id: 'ex-5',
    tier: 'Recovery',
    question: 'Which command safely undoes an already-pushed commit without rewriting public history?',
    options: ['git reset --hard HEAD~1', 'git revert HEAD', 'git branch -D main'],
    correctIndex: 1,
  },
  {
    id: 'ex-6',
    tier: 'Internals',
    question: 'What exact header does Git prepend before computing a Blob SHA-1 hash?',
    options: [
      '`file <name>\\0`',
      '`blob <byte_length>\\0`',
      '`commit <tree>\\0`',
    ],
    correctIndex: 1,
  },
];

export function CertificationExamPage() {
  const { user, markScenarioCompleted } = useGitverseStore();
  const [started, setStarted] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [answers, setAnswers] = useState<Record<string, number>>({});

  // Practical Task 1: Rescue lost commit on recovery repo
  const [task1State, setTask1State] = useState(() => createSampleRepo('recovery'));
  const [task1Cmd, setTask1Cmd] = useState('');
  // Practical Task 2: Rebase feature/auth onto main
  const [task2State, setTask2State] = useState(() => createSampleRepo('rebase'));
  const [task2Cmd, setTask2Cmd] = useState('');

  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!started || submitted) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setSubmitted(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [started, submitted]);

  const runTask1 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!task1Cmd.trim()) return;
    setTask1State((s) => executeGitCommand(s, task1Cmd).state);
    setTask1Cmd('');
  };

  const runTask2 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!task2Cmd.trim()) return;
    setTask2State((s) => executeGitCommand(s, task2Cmd).state);
    setTask2Cmd('');
  };

  const task1Passed = Array.from(getReachableCommitIds(task1State)).some((id) =>
    Boolean(task1State.objects.commits[id]?.snapshot['secret-fix.ts'])
  );

  const task2Passed = (() => {
    const mainId = task2State.branches['main'];
    let curr: string | undefined = task2State.branches['feature/auth'];
    let steps = 0;
    while (curr && steps < 15) {
      if (curr === mainId) return true;
      const c: typeof task2State.objects.commits[string] | undefined = task2State.objects.commits[curr];
      if (!c || c.parents.length > 1) return false;
      curr = c.parents[0];
      steps++;
    }
    return false;
  })();

  const theoryCorrect = THEORY_QUESTIONS.filter((q) => answers[q.id] === q.correctIndex).length;
  const totalPoints = THEORY_QUESTIONS.length + 2;
  const earnedPoints = theoryCorrect + (task1Passed ? 1 : 0) + (task2Passed ? 1 : 0);
  const scorePct = Math.round((earnedPoints / totalPoints) * 100);
  const passed = submitted && scorePct >= 75;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const handleRestart = () => {
    setStarted(true);
    setSubmitted(false);
    setSecondsLeft(600);
    setAnswers({});
    setTask1State(createSampleRepo('recovery'));
    setTask2State(createSampleRepo('rebase'));
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Award className="w-6 h-6 text-[var(--git-yellow)]" aria-hidden="true" />
            GITVERSE Mastery Certification Exam
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Timed mixed assessment (6 theory questions + 2 live repository repair labs). Pass threshold: 75%.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge tone={secondsLeft < 60 ? 'red' : 'orange'} className="font-mono text-sm py-1 px-3">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" /> {mins}:{secs}
          </Badge>
          {!started ? (
            <Button size="sm" variant="primary" onClick={() => setStarted(true)}>
              <Play className="w-3.5 h-3.5" aria-hidden="true" /> Start Exam
            </Button>
          ) : (
            <Button size="sm" variant="outline" onClick={handleRestart}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Restart
            </Button>
          )}
        </div>
      </div>

      {!started ? (
        <Card>
          <CardContent className="p-6 space-y-3 text-sm">
            <p className="text-[var(--text-secondary)]">
              Ready to verify your mastery? You will have <strong>10 minutes</strong> to answer 6 technical Git architecture questions and execute live fixes in two simulated repositories.
            </p>
            <Button variant="primary" onClick={() => setStarted(true)}>
              <Play className="w-4 h-4" aria-hidden="true" /> Begin Certification Assessment
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-4">
            {THEORY_QUESTIONS.map((q, idx) => (
              <Card key={q.id}>
                <CardContent className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm">
                      Q{idx + 1}. {q.question}
                    </span>
                    <Badge tone="blue">{q.tier}</Badge>
                  </div>
                  <div className="space-y-1.5">
                    {q.options.map((opt, optIdx) => {
                      const picked = answers[q.id] === optIdx;
                      const isRight = q.correctIndex === optIdx;
                      return (
                        <label
                          key={opt}
                          className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer ${
                            submitted
                              ? isRight
                                ? 'border-[var(--git-green)] bg-[var(--git-green-soft)]'
                                : picked
                                  ? 'border-[var(--git-red)] bg-[var(--git-red-soft)]'
                                  : 'border-[var(--border-default)]'
                              : picked
                                ? 'border-[var(--git-orange)] bg-[var(--git-orange-soft)]'
                                : 'border-[var(--border-default)]'
                          }`}
                        >
                          <input
                            type="radio"
                            name={q.id}
                            disabled={submitted}
                            checked={picked}
                            onChange={() => setAnswers((a) => ({ ...a, [q.id]: optIdx }))}
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            ))}

            {/* Practical Lab 1 */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">
                  Practical Lab 1: Recover Lost Hotfix (`secret-fix.ts`) onto a Branch
                </CardTitle>
                <Badge tone={task1Passed ? 'green' : 'yellow'}>
                  {task1Passed ? 'Passed' : 'Pending'}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <p className="text-[var(--text-secondary)]">
                  Hint: Use `git branch rescue HEAD@{'{1}'}` or `git reset --hard HEAD@{'{1}'}`.
                </p>
                <form onSubmit={runTask1} className="flex gap-2">
                  <input
                    type="text"
                    disabled={submitted}
                    value={task1Cmd}
                    onChange={(e) => setTask1Cmd(e.target.value)}
                    placeholder="Run git command on Lab 1..."
                    aria-label="Exam practical lab 1 command"
                    className="flex-1 px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono"
                  />
                  <Button type="submit" size="sm" variant="secondary" disabled={submitted}>
                    Execute
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Practical Lab 2 */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">
                  Practical Lab 2: Linearly Rebase `feature/auth` onto `main`
                </CardTitle>
                <Badge tone={task2Passed ? 'green' : 'yellow'}>
                  {task2Passed ? 'Passed' : 'Pending'}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <p className="text-[var(--text-secondary)]">
                  You are currently on `feature/auth`. Replay its commits cleanly onto `main`.
                </p>
                <form onSubmit={runTask2} className="flex gap-2">
                  <input
                    type="text"
                    disabled={submitted}
                    value={task2Cmd}
                    onChange={(e) => setTask2Cmd(e.target.value)}
                    placeholder="Run git command on Lab 2..."
                    aria-label="Exam practical lab 2 command"
                    className="flex-1 px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono"
                  />
                  <Button type="submit" size="sm" variant="secondary" disabled={submitted}>
                    Execute
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          {!submitted ? (
            <Button
              variant="primary"
              size="lg"
              onClick={() => {
                setSubmitted(true);
                if (scorePct >= 75) markScenarioCompleted('exam-certified');
              }}
            >
              Submit &amp; Grade Certification Exam
            </Button>
          ) : (
            <div
              className={`p-6 rounded-2xl border space-y-3 ${
                passed
                  ? 'border-[var(--git-green)] bg-[var(--git-green-soft)]'
                  : 'border-[var(--git-red)] bg-[var(--git-red-soft)]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-6 h-6 text-[var(--git-green)]" aria-hidden="true" />
                  <h2 className="text-xl font-bold">
                    {passed ? 'GITVERSE Mastery Certificate Earned!' : `Score: ${scorePct}% (75% required)`}
                  </h2>
                </div>
                <Badge tone={passed ? 'green' : 'red'} className="text-sm font-mono">
                  {earnedPoints}/{totalPoints} ({scorePct}%)
                </Badge>
              </div>
              {passed && (
                <div className="p-5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] space-y-2">
                  <div className="text-xs uppercase tracking-widest text-[var(--git-orange)] font-bold">
                    Certificate of Version Control Mastery
                  </div>
                  <div className="text-lg font-bold">
                    Awarded to: {user ? user.username : 'GITVERSE Learner'}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Passed Theory ({theoryCorrect}/{THEORY_QUESTIONS.length}) &amp; Live Git Repair Labs ({(task1Passed ? 1 : 0) + (task2Passed ? 1 : 0)}/2) on {new Date().toISOString().slice(0, 10)}.
                  </div>
                  <Button size="sm" variant="outline" onClick={() => window.print()}>
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" /> Print / Save PDF Certificate
                  </Button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
