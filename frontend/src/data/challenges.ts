import { getHeadCommitId, getReachableCommitIds } from '@/engine/repoHelpers';
import type { GitRepoState } from '@/engine/types';
import type { PracticeChallenge } from './types';

export const PRACTICE_CHALLENGES: PracticeChallenge[] = [
  {
    id: 'ch-init-commit',
    title: 'Initialize & Record First Snapshot',
    difficulty: 'beginner',
    category: 'Fundamentals',
    xp: 100,
    scenario: 'You created a brand-new folder with `README.md`. Git is not tracking it yet.',
    objective: 'Initialize a Git repository, stage `README.md`, and record your first commit.',
    preset: 'empty',
    instructions: [
      'Run `git init` (already initialized or ensure initialized).',
      'Stage `README.md` into the Staging Area.',
      'Commit with a descriptive `-m "..."` message.',
    ],
    hints: [
      'Use `git status` to see untracked files.',
      'Run `git add README.md` to stage.',
      'Run `git commit -m "chore: initial commit"` to commit.',
    ],
    expectedOutcome: 'Repository is initialized, `main` points to 1 commit, and `README.md` is committed.',
    solutionCommands: ['git init', 'git add README.md', 'git commit -m "chore: initial commit"'],
    explanation: 'Initializing creates `.git/`, `git add` writes the blob & updates `.git/index`, and `git commit` creates the tree + root commit.',
    validate: (state) => {
      if (!state.initialized) return { passed: false, feedback: 'Repository is not initialized yet.' };
      const headId = getHeadCommitId(state);
      if (!headId) return { passed: false, feedback: 'No commits exist yet.' };
      const c = state.objects.commits[headId];
      if (!c.snapshot['README.md']) return { passed: false, feedback: '`README.md` must be included in the commit snapshot.' };
      return { passed: true, feedback: 'First snapshot recorded cleanly on `main`!' };
    },
  },
  {
    id: 'ch-branch-switch',
    title: 'Create & Work on a Feature Branch',
    difficulty: 'beginner',
    category: 'Branching',
    xp: 150,
    scenario: 'Keep `main` stable while developing a new `feature/docs` branch.',
    objective: 'Create branch `feature/docs`, switch to it, add a new file `GUIDE.md`, and commit it.',
    preset: 'basic',
    instructions: [
      'Create and switch to `feature/docs`.',
      'Create `GUIDE.md` (e.g., `echo "Guide" > GUIDE.md`) and stage it.',
      'Commit your change on `feature/docs`.',
    ],
    hints: [
      'Use `git switch -c feature/docs`.',
      'Use `echo "# Guide" > GUIDE.md` followed by `git add GUIDE.md`.',
      'Commit with `git commit -m "docs: add guide"`.',
    ],
    expectedOutcome: '`feature/docs` is checked out and ahead of `main` by at least 1 commit containing `GUIDE.md`.',
    solutionCommands: [
      'git switch -c feature/docs',
      'echo "# Guide" > GUIDE.md',
      'git add GUIDE.md',
      'git commit -m "docs: add guide"',
    ],
    explanation: 'Feature branches isolate work so `main` stays deployable while you iterate.',
    validate: (state) => {
      if (!state.branches['feature/docs']) return { passed: false, feedback: 'Branch `feature/docs` does not exist yet.' };
      const featTip = state.branches['feature/docs'];
      if (featTip === state.branches['main']) return { passed: false, feedback: 'Make a new commit on `feature/docs` so it advances past `main`.' };
      if (!state.objects.commits[featTip]?.snapshot['GUIDE.md']) {
        return { passed: false, feedback: 'Commit a file named `GUIDE.md` on `feature/docs`.' };
      }
      return { passed: true, feedback: 'Great! `feature/docs` cleanly diverges with `GUIDE.md` while `main` remains untouched.' };
    },
  },
  {
    id: 'ch-merge-conflict',
    title: 'Resolve a 3-Way Merge Conflict',
    difficulty: 'intermediate',
    category: 'Merging',
    xp: 250,
    scenario: '`main` and `feature/config` both modified `app.ts` on the same lines.',
    objective: 'Merge `feature/config` into `main`, resolve all conflict markers cleanly, stage `app.ts`, and complete the merge commit.',
    preset: 'conflict',
    instructions: [
      'Run `git merge feature/config` to trigger and inspect the conflict.',
      'Update `app.ts` (via terminal `echo` or the Conflict Resolution Lab) so no `<<<<<<<` markers remain.',
      'Run `git add app.ts` and `git commit -m "Merge feature/config"`.',
    ],
    hints: [
      'Start with `git merge feature/config`.',
      'Write clean content: `echo "export const port = 8080;" > app.ts`.',
      'Stage with `git add app.ts` and finish with `git commit -m "merge config"`.',
    ],
    expectedOutcome: 'Merge finished (`mergeState` cleared) and `main` tip has 2 parents.',
    solutionCommands: [
      'git merge feature/config',
      'echo "export const port = 8080;" > app.ts',
      'git add app.ts',
      'git commit -m "merge feature/config"',
    ],
    explanation: '3-way merge pauses when both branches edit the same lines; staging the resolved file tells Git the conflict is resolved.',
    validate: (state) => {
      if (state.mergeState?.inProgress) return { passed: false, feedback: 'Merge is still in progress. Resolve conflicts, `git add`, and `git commit`.' };
      const tip = state.branches['main'];
      const c = tip ? state.objects.commits[tip] : null;
      if (!c || c.parents.length < 2) return { passed: false, feedback: 'Run `git merge feature/config` on `main` to create a 2-parent merge commit.' };
      if (c.snapshot['app.ts']?.includes('<<<<<<<')) return { passed: false, feedback: 'Conflict markers still remain in `app.ts`.' };
      return { passed: true, feedback: 'Conflict resolved cleanly and 2-parent merge commit recorded!' };
    },
  },
  {
    id: 'ch-rebase-linear',
    title: 'Linearize History with Rebase',
    difficulty: 'advanced',
    category: 'Rebasing',
    xp: 350,
    scenario: 'Your `feature/auth` branch has diverged from `main`. Your team prefers a clean linear history before opening a PR.',
    objective: 'Rebase `feature/auth` onto `main` so `main` becomes a direct ancestor of `feature/auth` without a merge commit.',
    preset: 'rebase',
    instructions: [
      'Confirm you are on `feature/auth` (`git status`).',
      'Replay `feature/auth` commits onto `main` using `git rebase main`.',
    ],
    hints: ['Make sure HEAD is on `feature/auth`, then run `git rebase main`.'],
    expectedOutcome: '`feature/auth` sits directly on top of `main` with newly hashed commits and zero merge commits.',
    solutionCommands: ['git rebase main'],
    explanation: 'Rebasing replays your feature commits sequentially on top of `main`, producing a linear DAG.',
    validate: (state) => {
      const mainId = state.branches['main'];
      const featId = state.branches['feature/auth'];
      if (!mainId || !featId) return { passed: false, feedback: 'Missing branches.' };
      // Walk parents from featId to check if mainId is an ancestor with no 2-parent merge commit
      let curr: string | undefined = featId;
      let steps = 0;
      while (curr && steps < 20) {
        if (curr === mainId) return { passed: true, feedback: 'Linear rebase complete! `main` is now a direct ancestor of `feature/auth`.' };
        const c: GitRepoState['objects']['commits'][string] | undefined = state.objects.commits[curr];
        if (!c || c.parents.length > 1) break;
        curr = c.parents[0];
        steps++;
      }
      return { passed: false, feedback: '`feature/auth` is not yet rebased directly onto `main`.' };
    },
  },
  {
    id: 'ch-reflog-rescue',
    title: 'Rescue a Lost Hotfix via Reflog',
    difficulty: 'expert',
    category: 'Recovery',
    xp: 500,
    scenario: 'Someone ran `git reset --hard HEAD~1` and accidentally wiped out `wip: critical hotfix before accidental reset`.',
    objective: 'Inspect `git reflog`, locate the orphaned commit hash, and restore it by creating a branch `rescue/hotfix` pointing to it (or resetting `main` to it).',
    preset: 'recovery',
    instructions: [
      'Run `git reflog` to discover the lost commit SHA.',
      'Inspect it with `git show HEAD@{1}`.',
      'Create branch `rescue/hotfix` at that commit (or `git cherry-pick` / `git branch rescue/hotfix HEAD@{1}`).',
    ],
    hints: [
      'Run `git reflog` and look for `wip: critical hotfix`.',
      'Run `git branch rescue/hotfix HEAD@{1}` (or `git reset --hard HEAD@{1}`).',
    ],
    expectedOutcome: 'The `wip: critical hotfix` commit (`secret-fix.ts`) is reachable again from a branch pointer.',
    solutionCommands: ['git reflog', 'git branch rescue/hotfix HEAD@{1}'],
    explanation: 'Resetting only moves branch pointers; the commit object remains in `.git/objects` and is indexed by `.git/logs/HEAD` until GC expires it.',
    validate: (state) => {
      const reachable = getReachableCommitIds(state);
      const rescued = Array.from(reachable).some((id) =>
        Boolean(state.objects.commits[id]?.snapshot['secret-fix.ts'])
      );
      if (!rescued) {
        return { passed: false, feedback: 'The lost commit containing `secret-fix.ts` is still unreachable.' };
      }
      return { passed: true, feedback: 'Commit rescued from reflog and anchored safely to a branch!' };
    },
  },
];
