import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Flame,
  FlaskConical,
  GitBranch,
  Play,
  Sparkles,
  Swords,
  Target,
  TerminalSquare,
} from 'lucide-react';
import { ALL_LESSONS, CURRICULUM_MODULES, getLessonById } from '@/data/curriculum';
import { ALL_GIT_COMMANDS } from '@/data/commands';
import { PRACTICE_CHALLENGES } from '@/data/challenges';
import { computeEarnedBadges, useGitverseStore } from '@/store/useGitverseStore';
import { BeginnerTourModal } from '@/components/layout/BeginnerTourModal';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

export function DashboardPage() {
  const [tourOpen, setTourOpen] = useState(false);
  const {
    completedLessonIds,
    studiedCommandIds,
    completedChallengeIds,
    completedScenarioIds,
    quizScores,
    xp,
    streakDays,
    lastActiveLessonId,
    user,
  } = useGitverseStore();

  const lessonPct = Math.round((completedLessonIds.length / Math.max(1, ALL_LESSONS.length)) * 100);
  const cmdPct = Math.round((studiedCommandIds.length / Math.max(1, ALL_GIT_COMMANDS.length)) * 100);
  const challengePct = Math.round(
    (completedChallengeIds.length / Math.max(1, PRACTICE_CHALLENGES.length)) * 100
  );

  const quizValues = Object.values(quizScores);
  const theoryPct =
    quizValues.length > 0
      ? Math.round(
          (quizValues.reduce((acc, q) => acc + q.score, 0) /
            quizValues.reduce((acc, q) => acc + q.total, 0)) *
            100
        )
      : 0;

  const continueLesson = getLessonById(lastActiveLessonId) ?? ALL_LESSONS[0];
  const recommendedLessons = ALL_LESSONS.filter(
    (l) => !completedLessonIds.includes(l.id)
  ).slice(0, 3);
  const recentCommands = ALL_GIT_COMMANDS.filter((c) => studiedCommandIds.includes(c.id)).slice(-4);
  const badges = computeEarnedBadges({
    completedLessonIds,
    studiedCommandIds,
    completedChallengeIds,
    completedScenarioIds,
    xp,
  });

  const dailyDone = completedLessonIds.length > 0 || completedChallengeIds.length > 0;

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="orange">GITVERSE Learning Ecosystem</Badge>
            <Badge tone="blue">{CURRICULUM_MODULES.length} Modules</Badge>
            <Badge tone="green">{ALL_GIT_COMMANDS.length} Commands</Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Welcome back{user ? `, ${user.username}` : ''} — master Git visually.
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Understand Git. Visualize Everything. Master Version Control. Practice commands in a live commit DAG, explore internals, and solve real-world engineering incidents.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <Link to="/easy-guide">
              <Button variant="primary">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                New to Git? Easy 5-Min Guide
              </Button>
            </Link>
            <Link to={`/roadmap?lesson=${continueLesson.id}`}>
              <Button variant="outline">
                <Play className="w-4 h-4" aria-hidden="true" />
                Continue: {continueLesson.title}
              </Button>
            </Link>
            <Link to="/visualizer">
              <Button variant="outline">
                <GitBranch className="w-4 h-4" aria-hidden="true" />
                Open Visual Lab
              </Button>
            </Link>
            <Link to="/experiments">
              <Button variant="secondary">
                <FlaskConical className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
                Files &amp; Experiments
              </Button>
            </Link>
            <Button variant="ghost" onClick={() => setTourOpen(true)}>
              <Compass className="w-4 h-4 text-[var(--git-blue)]" aria-hidden="true" />
              Guided Tour
            </Button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3 shrink-0">
          <div className="p-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)]/60">
            <div className="text-xs text-[var(--text-secondary)]">Total XP</div>
            <div className="text-xl font-bold font-mono text-[var(--git-orange)] mt-0.5 flex items-center gap-1">
              <Flame className="w-4 h-4" aria-hidden="true" /> {xp}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)]/60">
            <div className="text-xs text-[var(--text-secondary)]">Lessons</div>
            <div className="text-xl font-bold font-mono text-[var(--git-green)] mt-0.5">
              {completedLessonIds.length}/{ALL_LESSONS.length}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)]/60">
            <div className="text-xs text-[var(--text-secondary)]">Challenges</div>
            <div className="text-xl font-bold font-mono text-[var(--git-blue)] mt-0.5">
              {completedChallengeIds.length}/{PRACTICE_CHALLENGES.length}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)]/60">
            <div className="text-xs text-[var(--text-secondary)]">Streak</div>
            <div className="text-xl font-bold font-mono mt-0.5">{streakDays} day(s)</div>
          </div>
        </div>
      </section>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Skill Breakdown: Theory vs Practical */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Skill Breakdown &amp; Learning Path</CardTitle>
            <Link to="/progress" className="text-xs text-[var(--git-orange)] hover:underline">
              Full Analytics
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              { label: 'Curriculum Lessons Completed', pct: lessonPct, color: 'bg-[var(--git-green)]' },
              { label: 'Theoretical Quiz Accuracy', pct: theoryPct, color: 'bg-[var(--git-blue)]' },
              { label: 'Practical Arena Mastery', pct: challengePct, color: 'bg-[var(--git-orange)]' },
              { label: 'Command Reference Studied', pct: cmdPct, color: 'bg-[var(--git-purple)]' },
            ].map((bar) => (
              <div key={bar.label} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">{bar.label}</span>
                  <span className="font-mono text-[var(--text-secondary)]">{bar.pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                  <div className={`h-full ${bar.color} transition-all`} style={{ width: `${bar.pct}%` }} />
                </div>
              </div>
            ))}

            {/* Daily Learning Objective */}
            <div className="mt-4 p-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)]/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Target className="w-5 h-5 text-[var(--git-orange)] shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold">Daily Learning Objective</div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Complete at least 1 interactive lesson or Practice Arena challenge today.
                  </div>
                </div>
              </div>
              <Badge tone={dailyDone ? 'green' : 'yellow'}>
                {dailyDone ? 'Completed' : 'In Progress'}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Achievements */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="w-4 h-4 text-[var(--git-yellow)]" aria-hidden="true" />
              Achievements
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {badges.map((b) => (
              <div
                key={b.id}
                className={`p-2.5 rounded-lg border flex items-start gap-2.5 ${
                  b.earned
                    ? 'border-[var(--git-green)]/40 bg-[var(--git-green-soft)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-elevated)]/30 opacity-65'
                }`}
              >
                <CheckCircle2
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    b.earned ? 'text-[var(--git-green)]' : 'text-[var(--text-muted)]'
                  }`}
                  aria-hidden="true"
                />
                <div>
                  <div className="text-xs font-semibold">{b.name}</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">{b.description}</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Recommended Lessons & Recently Studied Commands */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[var(--git-blue)]" aria-hidden="true" />
              Recommended Next Lessons
            </CardTitle>
            <Link to="/roadmap" className="text-xs text-[var(--git-orange)] hover:underline">
              All 18 Modules
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {recommendedLessons.map((lesson) => (
              <Link
                key={lesson.id}
                to={`/roadmap?lesson=${lesson.id}`}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--border-default)] hover:border-[var(--git-orange)] transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{lesson.title}</div>
                  <div className="text-xs text-[var(--text-secondary)] truncate">{lesson.summary}</div>
                </div>
                <ArrowRight className="w-4 h-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TerminalSquare className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
              Recently Studied Commands &amp; Quick Labs
            </CardTitle>
            <Link to="/commands" className="text-xs text-[var(--git-orange)] hover:underline">
              Command Explorer
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentCommands.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {recentCommands.map((c) => (
                  <Link key={c.id} to={`/commands?cmd=${c.id}`}>
                    <Badge tone="orange" className="font-mono py-1 px-2.5">
                      {c.name}
                    </Badge>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">
                Open the Command Explorer to study any porcelain or plumbing Git command.
              </p>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <Link
                to="/fundamentals"
                className="p-3 rounded-xl border border-[var(--border-default)] hover:border-[var(--git-orange)] transition-colors"
              >
                <div className="text-xs font-semibold">3-Stage Architecture</div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  Working Dir → Index → Repo
                </div>
              </Link>
              <Link
                to="/practice"
                className="p-3 rounded-xl border border-[var(--border-default)] hover:border-[var(--git-orange)] transition-colors"
              >
                <div className="text-xs font-semibold flex items-center gap-1">
                  <Swords className="w-3.5 h-3.5 text-[var(--git-orange)]" aria-hidden="true" /> Practice Arena
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  Graded repo challenges
                </div>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
      <BeginnerTourModal open={tourOpen} onClose={() => setTourOpen(false)} />
    </div>
  );
}
