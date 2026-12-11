import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { executeGitCommand, startRebaseExecution } from '@/engine/gitEngine';
import { createSampleRepo, type SampleRepoPreset } from '@/engine/repoHelpers';
import type { CommandResult, GitHooksConfig, GitRepoState, RebaseTodoItem } from '@/engine/types';
import { ALL_LESSONS, CURRICULUM_MODULES } from '@/data/curriculum';
import { applyColorScheme, getStoredColorScheme, type ColorSchemePreference } from '@/lib/theme';
import type { TerminalMode } from '@/components/terminal/GitTerminal';

export interface CommandLogEntry {
  id: number;
  command: string;
  ok: boolean;
  stdout: string;
  stderr: string;
  explanation: string;
}

export interface UserAccount {
  id: string;
  username: string;
  email: string;
  role: string;
}

interface GitverseState {
  // Interactive lab state
  repoState: GitRepoState;
  repoSnapshots: GitRepoState[];
  activePreset: SampleRepoPreset;
  commandHistory: CommandLogEntry[];
  terminalMode: TerminalMode;

  // Progress & Assessment
  completedLessonIds: string[];
  studiedCommandIds: string[];
  completedChallengeIds: string[];
  completedScenarioIds: string[];
  quizScores: Record<string, { score: number; total: number }>;
  bookmarkedLessonIds: string[];
  recentLessonIds: string[];
  xp: number;
  streakDays: number;
  lastActiveLessonId: string;

  // Preferences & Auth
  colorScheme: ColorSchemePreference;
  user: UserAccount | null;
  authToken: string | null;

  // Actions
  runCommand: (cmd: string) => CommandResult;
  undoLastCommand: () => void;
  resetRepo: (preset?: SampleRepoPreset) => void;
  editWorkingFile: (path: string, content: string) => void;
  deleteWorkingFile: (path: string) => void;
  stagePartialFile: (path: string, indexContent: string, description: string) => void;
  setHookRule: (key: keyof GitHooksConfig, enabled: boolean) => void;
  importRepoState: (nextState: GitRepoState) => void;
  runInteractiveRebase: (ontoId: string, ontoLabel: string, todo: RebaseTodoItem[]) => CommandResult;
  setTerminalMode: (mode: TerminalMode) => void;
  setColorScheme: (pref: ColorSchemePreference) => void;

  markLessonCompleted: (lessonId: string) => void;
  recordLessonVisit: (lessonId: string) => void;
  toggleBookmarkLesson: (lessonId: string) => void;
  markCommandStudied: (commandId: string) => void;
  recordQuizScore: (lessonId: string, score: number, total: number) => void;
  markChallengeCompleted: (challengeId: string, xpReward: number) => void;
  markScenarioCompleted: (scenarioId: string) => void;
  setAuthSession: (user: UserAccount | null, token: string | null) => void;
  resetAllProgress: () => void;
}

export const useGitverseStore = create<GitverseState>()(
  persist(
    (set, get) => ({
      repoState: createSampleRepo('branched'),
      repoSnapshots: [],
      activePreset: 'branched',
      commandHistory: [],
      terminalMode: 'simulation',

      completedLessonIds: [],
      studiedCommandIds: [],
      completedChallengeIds: [],
      completedScenarioIds: [],
      quizScores: {},
      bookmarkedLessonIds: [],
      recentLessonIds: ['mod-01-l1'],
      xp: 0,
      streakDays: 1,
      lastActiveLessonId: 'mod-01-l1',

      colorScheme: getStoredColorScheme(),
      user: null,
      authToken: null,

      runCommand: (cmd) => {
        const current = get().repoState;
        const result = executeGitCommand(current, cmd);
        set((s) => ({
          repoState: result.state,
          repoSnapshots: [current, ...s.repoSnapshots.slice(0, 29)],
          commandHistory: [
            {
              id: Date.now() + Math.random(),
              command: cmd,
              ok: result.ok,
              stdout: result.stdout,
              stderr: result.stderr,
              explanation: result.explanation,
            },
            ...s.commandHistory.slice(0, 49),
          ],
        }));
        return result;
      },

      undoLastCommand: () => {
        const { repoSnapshots, commandHistory } = get();
        if (repoSnapshots.length === 0) return;
        const [previous, ...rest] = repoSnapshots;
        set({
          repoState: previous,
          repoSnapshots: rest,
          commandHistory: commandHistory.slice(1),
        });
      },

      resetRepo: (preset) => {
        const nextPreset = preset ?? get().activePreset;
        set({
          repoState: createSampleRepo(nextPreset),
          repoSnapshots: [],
          activePreset: nextPreset,
          commandHistory: [],
        });
      },

      editWorkingFile: (path, content) => {
        set((s) => ({
          repoState: {
            ...s.repoState,
            workingTree: {
              ...s.repoState.workingTree,
              [path]: content,
            },
          },
        }));
      },

      deleteWorkingFile: (path) => {
        set((s) => {
          const nextTree = { ...s.repoState.workingTree };
          delete nextTree[path];
          return {
            repoState: {
              ...s.repoState,
              workingTree: nextTree,
            },
          };
        });
      },

      stagePartialFile: (path, indexContent, description) => {
        set((s) => ({
          repoSnapshots: [s.repoState, ...s.repoSnapshots.slice(0, 29)],
          repoState: {
            ...s.repoState,
            index: {
              ...s.repoState.index,
              [path]: indexContent,
            },
          },
          commandHistory: [
            {
              id: Date.now() + Math.random(),
              command: `git add -p ${path}`,
              ok: true,
              stdout: description,
              stderr: '',
              explanation: `Partially staged selected hunk(s) of \`${path}\` into \`.git/index\` while leaving remaining edits unstaged.`,
            },
            ...s.commandHistory.slice(0, 49),
          ],
        }));
      },

      setHookRule: (key, enabled) => {
        set((s) => ({
          repoState: {
            ...s.repoState,
            hooks: {
              ...s.repoState.hooks,
              [key]: enabled,
            },
          },
        }));
      },

      importRepoState: (nextState) => {
        set({
          repoState: nextState,
          repoSnapshots: [],
          commandHistory: [],
        });
      },

      runInteractiveRebase: (ontoId, ontoLabel, todo) => {
        const res = startRebaseExecution(get().repoState, ontoId, ontoLabel, todo);
        set((s) => ({
          repoState: res.state,
          commandHistory: [
            {
              id: Date.now() + Math.random(),
              command: `git rebase -i ${ontoLabel}`,
              ok: res.ok,
              stdout: res.stdout,
              stderr: res.stderr,
              explanation: res.explanation,
            },
            ...s.commandHistory.slice(0, 49),
          ],
        }));
        return res;
      },

      setTerminalMode: (terminalMode) => set({ terminalMode }),

      setColorScheme: (colorScheme) => {
        applyColorScheme(colorScheme);
        set({ colorScheme });
      },

      markLessonCompleted: (lessonId) => {
        const state = get();
        if (state.completedLessonIds.includes(lessonId)) return;
        const nextCompleted = [...state.completedLessonIds, lessonId];
        set({
          completedLessonIds: nextCompleted,
          xp: state.xp + 50,
          lastActiveLessonId: lessonId,
        });
        syncProgressToApi(get());
      },

      recordLessonVisit: (lessonId) => {
        const state = get();
        const recent = [lessonId, ...state.recentLessonIds.filter((id) => id !== lessonId)].slice(0, 6);
        set({ recentLessonIds: recent, lastActiveLessonId: lessonId });
      },

      toggleBookmarkLesson: (lessonId) => {
        const state = get();
        const exists = state.bookmarkedLessonIds.includes(lessonId);
        set({
          bookmarkedLessonIds: exists
            ? state.bookmarkedLessonIds.filter((id) => id !== lessonId)
            : [...state.bookmarkedLessonIds, lessonId],
        });
      },

      markCommandStudied: (commandId) => {
        const state = get();
        if (state.studiedCommandIds.includes(commandId)) return;
        set({
          studiedCommandIds: [...state.studiedCommandIds, commandId],
          xp: state.xp + 15,
        });
        syncProgressToApi(get());
      },

      recordQuizScore: (lessonId, score, total) => {
        const state = get();
        const prev = state.quizScores[lessonId];
        const bonus = !prev && score === total ? 40 : 0;
        set({
          quizScores: { ...state.quizScores, [lessonId]: { score, total } },
          xp: state.xp + bonus,
        });
        const token = get().authToken;
        if (token) {
          void fetch(`/api/v1/progress/quizzes/${encodeURIComponent(lessonId)}/attempt`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ score, total }),
          }).catch(() => {});
        }
        syncProgressToApi(get());
      },

      markChallengeCompleted: (challengeId, xpReward) => {
        const state = get();
        if (state.completedChallengeIds.includes(challengeId)) return;
        set({
          completedChallengeIds: [...state.completedChallengeIds, challengeId],
          xp: state.xp + xpReward,
        });
        const token = get().authToken;
        if (token) {
          void fetch(`/api/v1/progress/challenges/${encodeURIComponent(challengeId)}/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ passed: true, commands: [] }),
          }).catch(() => {});
        }
        syncProgressToApi(get());
      },

      markScenarioCompleted: (scenarioId) => {
        const state = get();
        if (state.completedScenarioIds.includes(scenarioId)) return;
        set({
          completedScenarioIds: [...state.completedScenarioIds, scenarioId],
          xp: state.xp + 75,
        });
        syncProgressToApi(get());
      },

      setAuthSession: (user, authToken) => set({ user, authToken }),

      resetAllProgress: () =>
        set({
          completedLessonIds: [],
          studiedCommandIds: [],
          completedChallengeIds: [],
          completedScenarioIds: [],
          quizScores: {},
          bookmarkedLessonIds: [],
          recentLessonIds: ['mod-01-l1'],
          xp: 0,
          lastActiveLessonId: 'mod-01-l1',
        }),
    }),
    {
      name: 'gitverse-store-v1',
      partialize: (s) => ({
        completedLessonIds: s.completedLessonIds,
        studiedCommandIds: s.studiedCommandIds,
        completedChallengeIds: s.completedChallengeIds,
        completedScenarioIds: s.completedScenarioIds,
        quizScores: s.quizScores,
        bookmarkedLessonIds: s.bookmarkedLessonIds,
        recentLessonIds: s.recentLessonIds,
        xp: s.xp,
        streakDays: s.streakDays,
        lastActiveLessonId: s.lastActiveLessonId,
        colorScheme: s.colorScheme,
        terminalMode: s.terminalMode,
        user: s.user,
        authToken: s.authToken,
      }),
    }
  )
);

async function syncProgressToApi(state: GitverseState): Promise<void> {
  if (!state.authToken) return;
  try {
    await fetch('/api/v1/progress/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${state.authToken}`,
      },
      body: JSON.stringify({
        completed_lessons: state.completedLessonIds,
        studied_commands: state.studiedCommandIds,
        completed_challenges: state.completedChallengeIds,
        completed_scenarios: state.completedScenarioIds,
        quiz_scores: state.quizScores,
        xp: state.xp,
      }),
    });
  } catch {
    // Non-blocking sync when backend is offline
  }
}

export function computeEarnedBadges(state: Pick<
  GitverseState,
  'completedLessonIds' | 'studiedCommandIds' | 'completedChallengeIds' | 'completedScenarioIds' | 'xp'
>) {
  const badges: { id: string; name: string; description: string; earned: boolean }[] = [
    {
      id: 'first-commit',
      name: 'First Snapshot',
      description: 'Complete your first lesson or challenge',
      earned: state.completedLessonIds.length >= 1 || state.completedChallengeIds.length >= 1,
    },
    {
      id: 'command-explorer',
      name: 'CLI Navigator',
      description: 'Study 10 or more Git commands',
      earned: state.studiedCommandIds.length >= 10,
    },
    {
      id: 'dag-architect',
      name: 'DAG Architect',
      description: 'Complete 3 or more Practice Arena challenges',
      earned: state.completedChallengeIds.length >= 3,
    },
    {
      id: 'incident-responder',
      name: 'Incident Responder',
      description: 'Solve 3 Real-World Git Mastery scenarios',
      earned: state.completedScenarioIds.length >= 3,
    },
    {
      id: 'git-master',
      name: 'Gitverse Master',
      description: 'Complete all 18 curriculum modules',
      earned:
        CURRICULUM_MODULES.every((m) =>
          m.lessons.every((l) => state.completedLessonIds.includes(l.id))
        ) && ALL_LESSONS.length > 0,
    },
  ];
  return badges;
}
