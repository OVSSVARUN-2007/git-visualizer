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
  {
    id: 'ch-stage-selective',
    title: 'Amend Commit & Clean Working Tree',
    difficulty: 'beginner',
    category: 'Commits',
    xp: 120,
    scenario: 'Your latest commit on `main` needs a clearer message (`feat: production config`) and an updated `README.md`.',
    objective: 'Append a line to `README.md`, stage it, and update the latest commit using `git commit --amend -m "feat: production config"`.',
    preset: 'basic',
    instructions: [
      'Append text to `README.md` (`echo "Production ready" >> README.md`).',
      'Stage `README.md` with `git add README.md`.',
      'Amend the commit with `git commit --amend -m "feat: production config"`.',
    ],
    hints: [
      'Run `echo "Production ready" >> README.md` then `git add README.md`.',
      'Run `git commit --amend -m "feat: production config"`.',
    ],
    expectedOutcome: 'The tip commit of `main` has message `"feat: production config"` and includes `"Production ready"` in `README.md`.',
    solutionCommands: [
      'echo "Production ready" >> README.md',
      'git add README.md',
      'git commit --amend -m "feat: production config"',
    ],
    explanation: '`git commit --amend` replaces the tip commit with a new SHA-1 keeping the same parent.',
    validate: (state) => {
      const tip = state.branches['main'];
      const c = tip ? state.objects.commits[tip] : null;
      if (!c) return { passed: false, feedback: 'No commit found on `main`.' };
      if (c.message !== 'feat: production config') {
        return { passed: false, feedback: 'Tip commit message must be `"feat: production config"`.' };
      }
      if (!c.snapshot['README.md']?.includes('Production ready')) {
        return { passed: false, feedback: 'Stage updated `README.md` containing `"Production ready"` before amending.' };
      }
      return { passed: true, feedback: 'Amended commit cleanly with updated snapshot and message!' };
    },
  },
  {
    id: 'ch-stash-switch',
    title: 'Stash WIP & Context Switch',
    difficulty: 'intermediate',
    category: 'Stashing',
    xp: 200,
    scenario: 'You edited `README.md` on `main`, but must inspect `feature/auth` cleanly and then restore your WIP edit back on `main`.',
    objective: 'Stash your dirty change (`git stash`), switch to `feature/auth` and back to `main`, and pop the stash (`git stash pop`).',
    preset: 'branched',
    instructions: [
      'Create a dirty change: `echo "wip note" >> README.md`.',
      'Save it with `git stash push -m "wip note"`.',
      'Switch to `feature/auth`, switch back to `main`, and restore with `git stash pop`.',
    ],
    hints: [
      'Run `echo "wip note" >> README.md` then `git stash`.',
      'After `git switch feature/auth` and `git switch main`, run `git stash pop`.',
    ],
    expectedOutcome: 'You are back on `main`, stash list is empty, and `README.md` contains `"wip note"`.',
    solutionCommands: [
      'echo "wip note" >> README.md',
      'git stash push -m "wip note"',
      'git switch feature/auth',
      'git switch main',
      'git stash pop',
    ],
    explanation: '`git stash` safely parks uncommitted work so branch switches remain conflict-free.',
    validate: (state, history) => {
      if (state.HEAD.type !== 'branch' || state.HEAD.ref !== 'main') {
        return { passed: false, feedback: 'Return to branch `main`.' };
      }
      if (!history.some((c) => c.includes('git switch feature/auth'))) {
        return { passed: false, feedback: 'Practice switching to `feature/auth` while stashed first.' };
      }
      if (state.stashes.length > 0) {
        return { passed: false, feedback: 'Pop the stash with `git stash pop` so the stack is empty.' };
      }
      if (!state.workingTree['README.md']?.includes('wip note')) {
        return { passed: false, feedback: 'Make sure `"wip note"` is restored in `README.md`.' };
      }
      return { passed: true, feedback: 'Context switched and stashed WIP restored cleanly!' };
    },
  },
  {
    id: 'ch-cherry-pick',
    title: 'Cherry-Pick a Targeted Auth Commit',
    difficulty: 'intermediate',
    category: 'Branching',
    xp: 220,
    scenario: 'Only the validation commit at the tip of `feature/auth` is needed urgently on `main`, without merging the rest of the branch.',
    objective: 'Run `git cherry-pick feature/auth` while on `main` to copy that commit onto `main`.',
    preset: 'branched',
    instructions: [
      'Verify you are on `main` (`git status`).',
      'Copy the tip commit of `feature/auth` using `git cherry-pick feature/auth`.',
    ],
    hints: ['Run `git cherry-pick feature/auth` while on `main`.'],
    expectedOutcome: '`main` advances with a new single-parent commit carrying the `feature/auth` tip message.',
    solutionCommands: ['git cherry-pick feature/auth'],
    explanation: 'Cherry-pick applies a single commit diff as a fresh commit on HEAD without merging branch topology.',
    validate: (state) => {
      const tip = state.branches['main'];
      const c = tip ? state.objects.commits[tip] : null;
      if (!c || c.parents.length !== 1 || !c.message.includes('validate non-empty username')) {
        return { passed: false, feedback: 'Cherry-pick `feature/auth` onto `main`.' };
      }
      return { passed: true, feedback: 'Targeted commit cherry-picked onto `main`!' };
    },
  },
  {
    id: 'ch-safe-revert',
    title: 'Safely Revert a Pushed Commit',
    difficulty: 'advanced',
    category: 'Recovery',
    xp: 300,
    scenario: 'The latest commit on `main` (`feat: add healthcheck endpoint`) was already pushed to `origin` and caused a regression.',
    objective: 'Undo the commit without rewriting shared history using `git revert HEAD`.',
    preset: 'branched',
    instructions: [
      'Inspect `git log --oneline` to confirm the tip commit on `main`.',
      'Run `git revert HEAD` to create a safe inverse commit.',
    ],
    hints: ['Run `git revert HEAD` while on `main`.'],
    expectedOutcome: '`main` has a new `Revert "feat: add healthcheck endpoint"` commit and `health.ts` is removed.',
    solutionCommands: ['git revert HEAD'],
    explanation: '`git revert` preserves immutable public history while cleanly cancelling the unwanted diff.',
    validate: (state) => {
      const tip = state.branches['main'];
      const c = tip ? state.objects.commits[tip] : null;
      if (!c || !c.message.startsWith('Revert "') || 'health.ts' in c.snapshot) {
        return { passed: false, feedback: 'Run `git revert HEAD` on `main`.' };
      }
      return { passed: true, feedback: 'Public commit safely inverted via `git revert`!' };
    },
  },
  {
    id: 'ch-plumbing-commit',
    title: 'Craft a Commit Using Plumbing Commands',
    difficulty: 'expert',
    category: 'Internals',
    xp: 550,
    scenario: 'Understand what `git commit` does under the hood by creating an annotated Tree and Commit directly with plumbing commands.',
    objective: 'Create `plumbing.txt`, stage it with `git update-index --add plumbing.txt`, write a Tree via `git write-tree`, and inspect `git ls-files --stage`.',
    preset: 'basic',
    instructions: [
      'Create a file: `echo "plumbing works" > plumbing.txt`.',
      'Stage it via plumbing: `git update-index --add plumbing.txt`.',
      'Run `git write-tree` and `git ls-files --stage`.',
    ],
    hints: [
      'Run `echo "plumbing works" > plumbing.txt` then `git update-index --add plumbing.txt`.',
      'Run `git write-tree` and `git ls-files --stage`.',
    ],
    expectedOutcome: '`plumbing.txt` is indexed in `.git/index` and serialized into a Tree object in `.git/objects`.',
    solutionCommands: [
      'echo "plumbing works" > plumbing.txt',
      'git update-index --add plumbing.txt',
      'git write-tree',
      'git ls-files --stage',
    ],
    explanation: 'Porcelain `git add` + `git commit` internally invoke `update-index`, `write-tree`, `commit-tree`, and `update-ref`.',
    validate: (state, history) => {
      if (!('plumbing.txt' in state.index)) {
        return { passed: false, feedback: 'Index `plumbing.txt` using `git update-index --add plumbing.txt`.' };
      }
      if (!history.some((c) => c.startsWith('git write-tree'))) {
        return { passed: false, feedback: 'Run `git write-tree` to serialize the Index into a Tree object.' };
      }
      return { passed: true, feedback: 'Plumbing tree object written directly from `.git/index`!' };
    },
  },
];
