import React from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Clock, Award, TrendingUp } from 'lucide-react';
import { ALL_LESSONS, CURRICULUM_MODULES, getLessonById } from '@/data/curriculum';
import { ALL_GIT_COMMANDS } from '@/data/commands';
import { PRACTICE_CHALLENGES } from '@/data/challenges';
import { REAL_WORLD_SCENARIOS } from '@/data/scenariosAndReference';
import { computeEarnedBadges, useGitverseStore } from '@/store/useGitverseStore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';

export function ProgressPage() {
  const {
    completedLessonIds,
    studiedCommandIds,
    completedChallengeIds,
    completedScenarioIds,
    quizScores,
    bookmarkedLessonIds,
    recentLessonIds,
    xp,
  } = useGitverseStore();

  const quizEntries = Object.values(quizScores);
  const theoryCorrect = quizEntries.reduce((a, b) => a + b.score, 0);
  const theoryTotal = quizEntries.reduce((a, b) => a + b.total, 0);
  const theoryPct = theoryTotal > 0 ? Math.round((theoryCorrect / theoryTotal) * 100) : 0;

  const practicalTotal = PRACTICE_CHALLENGES.length + REAL_WORLD_SCENARIOS.length;
  const practicalDone = completedChallengeIds.length + completedScenarioIds.length;
  const practicalPct = Math.round((practicalDone / Math.max(1, practicalTotal)) * 100);

  const badges = computeEarnedBadges({
    completedLessonIds,
    studiedCommandIds,
    completedChallengeIds,
    completedScenarioIds,
    xp,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Progress Dashboard</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Separate tracking of Theoretical Knowledge (quizzes &amp; lessons) and Practical Proficiency (challenges &amp; rescue scenarios).
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-[var(--text-secondary)]">Total XP Earned</div>
            <div className="text-2xl font-bold font-mono text-[var(--git-orange)] mt-1">{xp}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-[var(--text-secondary)]">Theoretical Quiz Accuracy</div>
            <div className="text-2xl font-bold font-mono text-[var(--git-blue)] mt-1">{theoryPct}%</div>
            <div className="text-[11px] text-[var(--text-muted)]">{theoryCorrect}/{theoryTotal} questions</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-[var(--text-secondary)]">Practical Lab Proficiency</div>
            <div className="text-2xl font-bold font-mono text-[var(--git-green)] mt-1">{practicalPct}%</div>
            <div className="text-[11px] text-[var(--text-muted)]">{practicalDone}/{practicalTotal} labs solved</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-[var(--text-secondary)]">Command Mastery</div>
            <div className="text-2xl font-bold font-mono text-[var(--git-purple)] mt-1">
              {studiedCommandIds.length}/{ALL_GIT_COMMANDS.length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Module Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
            18-Module Completion Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {CURRICULUM_MODULES.map((mod) => {
            const done = mod.lessons.filter((l) => completedLessonIds.includes(l.id)).length;
            const total = mod.lessons.length;
            const pct = Math.round((done / Math.max(1, total)) * 100);
            return (
              <Link
                key={mod.id}
                to={`/roadmap?lesson=${mod.lessons[0].id}`}
                className="p-3 rounded-lg border border-[var(--border-default)] hover:border-[var(--git-orange)] transition-colors space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold truncate">{mod.number}. {mod.title}</span>
                  <span className="font-mono text-[var(--text-muted)]">{done}/{total}</span>
                </div>
                <div className="h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                  <div className="h-full bg-[var(--git-green)]" style={{ width: `${pct}%` }} />
                </div>
              </Link>
            );
          })}
        </CardContent>
      </Card>

      {/* Bookmarks, Recent & Badges */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
              Bookmarked Lessons
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {bookmarkedLessonIds.length === 0 ? (
              <p className="text-[var(--text-secondary)]">No bookmarked lessons yet.</p>
            ) : (
              bookmarkedLessonIds.map((id) => {
                const l = getLessonById(id);
                return l ? (
                  <Link key={id} to={`/roadmap?lesson=${id}`} className="block p-2 rounded-lg bg-[var(--bg-elevated)]/50 hover:text-[var(--git-orange)]">
                    {l.title}
                  </Link>
                ) : null;
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--git-blue)]" aria-hidden="true" />
              Recently Viewed Lessons
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {recentLessonIds.map((id) => {
              const l = getLessonById(id);
              return l ? (
                <Link key={id} to={`/roadmap?lesson=${id}`} className="block p-2 rounded-lg bg-[var(--bg-elevated)]/50 hover:text-[var(--git-orange)]">
                  {l.title}
                </Link>
              ) : null;
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="w-4 h-4 text-[var(--git-yellow)]" aria-hidden="true" />
              Badges ({badges.filter((b) => b.earned).length}/{badges.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {badges.map((b) => (
              <div key={b.id} className="flex items-center justify-between gap-2">
                <span>{b.name}</span>
                <Badge tone={b.earned ? 'green' : 'neutral'}>{b.earned ? 'Earned' : 'Locked'}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
