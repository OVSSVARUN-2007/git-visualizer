import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bookmark, CheckCircle2, Play, ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react';
import { ALL_LESSONS, CURRICULUM_MODULES, getLessonById } from '@/data/curriculum';
import { useGitverseStore } from '@/store/useGitverseStore';
import { executeGitCommand } from '@/engine/gitEngine';
import { createSampleRepo } from '@/engine/repoHelpers';
import { CommitGraphSvg } from '@/components/visualizer/CommitGraphSvg';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';

export function RoadmapPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeLessonId = searchParams.get('lesson') ?? ALL_LESSONS[0].id;
  const lesson = getLessonById(activeLessonId) ?? ALL_LESSONS[0];
  const activeIndex = ALL_LESSONS.findIndex((l) => l.id === lesson.id);

  const {
    completedLessonIds,
    bookmarkedLessonIds,
    markLessonCompleted,
    recordLessonVisit,
    toggleBookmarkLesson,
    recordQuizScore,
  } = useGitverseStore();

  const [demoState, setDemoState] = useState(() => createSampleRepo(lesson.demoPreset));
  const [demoLog, setDemoLog] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  useEffect(() => {
    recordLessonVisit(lesson.id);
    setDemoState(createSampleRepo(lesson.demoPreset));
    setDemoLog([]);
    setAnswers({});
    setQuizSubmitted(false);
  }, [lesson.id]);

  const selectLesson = (id: string) => {
    setSearchParams({ lesson: id });
  };

  const runDemoStep = (cmd: string) => {
    const res = executeGitCommand(demoState, cmd);
    setDemoState(res.state);
    setDemoLog((prev) => [`$ ${cmd}\n${res.stdout || res.stderr || '(ok)'}`, ...prev]);
  };

  const handleSubmitQuiz = () => {
    let correct = 0;
    lesson.quiz.forEach((q) => {
      if (answers[q.id] === q.correctIndex) correct += 1;
    });
    setQuizSubmitted(true);
    recordQuizScore(lesson.id, correct, lesson.quiz.length);
  };

  const isCompleted = completedLessonIds.includes(lesson.id);
  const isBookmarked = bookmarkedLessonIds.includes(lesson.id);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Learning Roadmap — 18 Modules</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Structured progression from zero-knowledge version control to Git internals &amp; incident mastery.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => toggleBookmarkLesson(lesson.id)}
            aria-pressed={isBookmarked}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-[var(--git-orange)] text-[var(--git-orange)]' : ''}`} aria-hidden="true" />
            {isBookmarked ? 'Bookmarked' : 'Bookmark'}
          </Button>
          <Button
            size="sm"
            variant={isCompleted ? 'success' : 'primary'}
            onClick={() => markLessonCompleted(lesson.id)}
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            {isCompleted ? 'Completed' : 'Mark Complete'}
          </Button>
        </div>
      </div>

      {/* 3-Column Split Layout: Left Modules Nav, Center Lesson Content, Right Live Visualization */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: Module & Lesson Navigation */}
        <aside className="xl:col-span-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] max-h-[75vh] overflow-y-auto p-3 space-y-3">
          {CURRICULUM_MODULES.map((mod) => {
            const modDone = mod.lessons.every((l) => completedLessonIds.includes(l.id));
            return (
              <div key={mod.id} className="space-y-1">
                <div className="flex items-center justify-between gap-2 px-2 py-1">
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    {mod.number}. {mod.title}
                  </span>
                  <Badge tone={modDone ? 'green' : 'neutral'}>{mod.difficulty}</Badge>
                </div>
                <ul className="space-y-0.5">
                  {mod.lessons.map((l) => {
                    const active = l.id === lesson.id;
                    const done = completedLessonIds.includes(l.id);
                    return (
                      <li key={l.id}>
                        <button
                          type="button"
                          onClick={() => selectLesson(l.id)}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            active
                              ? 'bg-[var(--git-orange-soft)] text-[var(--git-orange)] font-semibold'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <span className="truncate">{l.title}</span>
                          {done && <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[var(--git-green)]" aria-hidden="true" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </aside>

        {/* Center: Lesson Content + Quiz */}
        <article className="xl:col-span-5 space-y-4">
          <Card>
            <CardContent className="p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="orange">{lesson.durationMinutes} min</Badge>
                {lesson.commandsCovered.map((cmd) => (
                  <Badge key={cmd} tone="blue" className="font-mono">
                    {cmd}
                  </Badge>
                ))}
              </div>
              <h2 className="text-xl font-bold">{lesson.title}</h2>
              <p className="text-sm text-[var(--text-secondary)]">{lesson.summary}</p>

              <div className="p-3 rounded-lg bg-[var(--bg-elevated)]/60 border border-[var(--border-default)]">
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                  Learning Objectives
                </div>
                <ul className="list-disc list-inside text-xs space-y-1">
                  {lesson.objectives.map((obj) => (
                    <li key={obj}>{obj}</li>
                  ))}
                </ul>
              </div>

              {lesson.sections.map((sec) => (
                <section key={sec.heading} className="space-y-2">
                  <h3 className="text-base font-semibold">{sec.heading}</h3>
                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{sec.body}</p>
                  {sec.codeExample && (
                    <pre className="p-3 rounded-lg bg-[#0b0f17] text-slate-200 text-xs font-mono overflow-x-auto">
                      {sec.codeExample}
                    </pre>
                  )}
                  {sec.callout && (
                    <div
                      className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                        sec.callout.tone === 'danger'
                          ? 'border-[var(--git-red)]/50 bg-[var(--git-red-soft)]'
                          : 'border-[var(--git-yellow)]/50 bg-[var(--git-yellow-soft)]'
                      }`}
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <div className="font-semibold">{sec.callout.title}</div>
                        <div className="mt-0.5">{sec.callout.text}</div>
                      </div>
                    </div>
                  )}
                </section>
              ))}

              {/* Lesson Quiz */}
              {lesson.quiz.length > 0 && (
                <div className="pt-4 border-t border-[var(--border-default)] space-y-3">
                  <h3 className="text-sm font-semibold">Knowledge Check</h3>
                  {lesson.quiz.map((q) => (
                    <div key={q.id} className="space-y-2">
                      <p className="text-xs font-medium">{q.question}</p>
                      <div className="space-y-1.5">
                        {q.options.map((opt, idx) => {
                          const selected = answers[q.id] === idx;
                          const isCorrect = q.correctIndex === idx;
                          return (
                            <label
                              key={opt}
                              className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                                quizSubmitted
                                  ? isCorrect
                                    ? 'border-[var(--git-green)] bg-[var(--git-green-soft)]'
                                    : selected
                                      ? 'border-[var(--git-red)] bg-[var(--git-red-soft)]'
                                      : 'border-[var(--border-default)]'
                                  : selected
                                    ? 'border-[var(--git-orange)] bg-[var(--git-orange-soft)]'
                                    : 'border-[var(--border-default)] hover:bg-[var(--bg-elevated)]'
                              }`}
                            >
                              <input
                                type="radio"
                                name={q.id}
                                checked={selected}
                                onChange={() => setAnswers((a) => ({ ...a, [q.id]: idx }))}
                              />
                              <span>{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                      {quizSubmitted && (
                        <p className="text-xs text-[var(--text-secondary)] italic">{q.explanation}</p>
                      )}
                    </div>
                  ))}
                  <Button size="sm" variant="primary" onClick={handleSubmitQuiz}>
                    Check Answer
                  </Button>
                </div>
              )}

              {/* Prev / Next lesson nav */}
              <div className="pt-3 border-t border-[var(--border-default)] flex items-center justify-between">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={activeIndex <= 0}
                  onClick={() => selectLesson(ALL_LESSONS[activeIndex - 1].id)}
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" /> Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={activeIndex >= ALL_LESSONS.length - 1}
                  onClick={() => selectLesson(ALL_LESSONS[activeIndex + 1].id)}
                >
                  Next <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </article>

        {/* Right: Live Visualization & Interactive Demo */}
        <aside className="xl:col-span-4 space-y-4">
          <CommitGraphSvg state={demoState} height={270} compact title="Lesson Live Graph" />

          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  Interactive Lesson Commands
                </h3>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setDemoState(createSampleRepo(lesson.demoPreset));
                    setDemoLog([]);
                  }}
                >
                  Reset
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {lesson.demoCommands.map((cmd) => (
                  <Button
                    key={cmd}
                    size="sm"
                    variant="secondary"
                    className="font-mono text-[11px]"
                    onClick={() => runDemoStep(cmd)}
                  >
                    <Play className="w-3 h-3 text-[var(--git-orange)]" aria-hidden="true" />
                    {cmd}
                  </Button>
                ))}
              </div>
              {demoLog.length > 0 && (
                <pre className="p-2.5 rounded-lg bg-[#0b0f17] text-slate-200 text-[11px] font-mono max-h-44 overflow-y-auto">
                  {demoLog.join('\n\n')}
                </pre>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
