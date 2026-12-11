import type { SampleRepoPreset } from '@/engine/repoHelpers';
import type { GitRepoState } from '@/engine/types';

export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced' | 'expert';

export interface LessonQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface CurriculumLesson {
  id: string;
  moduleId: string;
  title: string;
  durationMinutes: number;
  summary: string;
  objectives: string[];
  sections: {
    heading: string;
    body: string;
    codeExample?: string;
    callout?: { tone: 'info' | 'warning' | 'danger'; title: string; text: string };
  }[];
  commandsCovered: string[];
  demoPreset: SampleRepoPreset;
  demoCommands: string[];
  quiz: LessonQuizQuestion[];
}

export interface CurriculumModule {
  id: string;
  number: string;
  title: string;
  difficulty: DifficultyLevel;
  description: string;
  commands: string[];
  lessons: CurriculumLesson[];
}

export type CommandKind = 'porcelain' | 'plumbing';
export type CommandCategory =
  | 'Local repository'
  | 'Remote repository'
  | 'Branching'
  | 'History'
  | 'Recovery'
  | 'Internals'
  | 'Configuration'
  | 'Security';

export interface GitCommandOption {
  flag: string;
  description: string;
}

export interface GitCommandExample {
  level: 'Basic' | 'Intermediate' | 'Advanced';
  command: string;
  description: string;
  expectedOutput: string;
  outputExplanation: string;
}

export interface GitCommandDoc {
  id: string;
  name: string;
  kind: CommandKind;
  category: CommandCategory;
  difficulty: DifficultyLevel;
  purpose: string;
  detailedExplanation: string;
  syntax: string;
  options: GitCommandOption[];
  parameters: { name: string; description: string }[];
  examples: GitCommandExample[];
  internalBehavior: string;
  visualFocus: 'three-stage' | 'graph' | 'internals' | 'remote';
  commonErrors: { error: string; fix: string }[];
  relatedCommands: string[];
  safetyWarning?: string;
  practicalExercise: {
    prompt: string;
    preset: SampleRepoPreset;
    starterCommand: string;
  };
}

export interface PracticeChallenge {
  id: string;
  title: string;
  difficulty: DifficultyLevel;
  category: string;
  xp: number;
  scenario: string;
  objective: string;
  preset: SampleRepoPreset;
  instructions: string[];
  hints: string[];
  expectedOutcome: string;
  solutionCommands: string[];
  explanation: string;
  validate: (state: GitRepoState, commandHistory: string[]) => { passed: boolean; feedback: string };
}

export interface RealWorldScenario {
  id: string;
  title: string;
  difficulty: DifficultyLevel;
  symptom: string;
  rootCause: string;
  preset: SampleRepoPreset;
  guidedSteps: { command: string; explanation: string }[];
  safetyNote: string;
  validatePractice: (state: GitRepoState) => { passed: boolean; feedback: string };
}

export interface GlossaryEntry {
  term: string;
  category: 'Architecture' | 'Objects' | 'Branching' | 'Remotes' | 'Recovery';
  definition: string;
  relatedCommand?: string;
}

export interface TroubleshootingItem {
  id: string;
  errorPattern: string;
  title: string;
  cause: string;
  safeFix: string[];
  avoid: string;
}
