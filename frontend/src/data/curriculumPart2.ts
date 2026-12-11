import type { CurriculumModule } from './types';

export const MODULES_10_18: CurriculumModule[] = [
  {
    id: 'mod-10',
    number: '10',
    title: 'Stashing & Temporary Work',
    difficulty: 'intermediate',
    description:
      'Saving uncommitted work cleanly, including untracked files (`-u`), named stashes, `apply` vs `pop`, `list`, `show`, `drop`, and resolving stash conflicts.',
    commands: ['git stash', 'git stash push', 'git stash list', 'git stash show', 'git stash apply', 'git stash pop', 'git stash drop', 'git stash clear'],
    lessons: [
      {
        id: 'mod-10-l1',
        moduleId: 'mod-10',
        title: 'Stashing Tracked & Untracked Changes',
        durationMinutes: 9,
        summary: 'Pause in-progress work cleanly to switch branches or pull urgent fixes.',
        objectives: [
          'Save named stashes including untracked files (`git stash push -u -m "..."`).',
          'Compare `apply` (keeps stash) vs `pop` (applies and drops).',
        ],
        sections: [
          {
            heading: 'What a Stash Actually Stores',
            body: 'Under the hood, `git stash` creates special commits recording your Index and Working Tree states, referenced by `refs/stash` and its reflog stack (`stash@{0}`, `stash@{1}`).',
            codeExample: 'git stash push -u -m "wip: auth validation"\ngit stash list\ngit stash pop',
          },
        ],
        commandsCovered: ['git stash', 'git stash push', 'git stash list', 'git stash apply', 'git stash pop', 'git stash drop'],
        demoPreset: 'basic',
        demoCommands: ['echo "wip" >> README.md', 'git stash push -m "wip readme"', 'git stash list', 'git stash pop'],
        quiz: [
          {
            id: 'q-10-1',
            question: 'By default, does `git stash` include newly created untracked files?',
            options: ['Yes, always', 'No, unless you pass `-u` (`--include-untracked`) or `-a`', 'Only if they are in `src/`'],
            correctIndex: 1,
            explanation: 'Default `git stash` saves tracked Working Tree and Index changes; pass `-u` to include untracked files.',
          },
        ],
      },
    ],
  },
  {
    id: 'mod-11',
    number: '11',
    title: 'Tags & Releases',
    difficulty: 'intermediate',
    description:
      'Lightweight vs Annotated tags, Semantic Versioning (SemVer), release management, listing, deleting, and pushing tags.',
    commands: ['git tag', 'git tag -a', 'git tag -d', 'git tag -l', 'git show-ref', 'git push --tags'],
    lessons: [
      {
        id: 'mod-11-l1',
        moduleId: 'mod-11',
        title: 'Lightweight vs Annotated Tags & SemVer',
        durationMinutes: 8,
        summary: 'Mark immutable release milestones with annotated tags and SemVer (`MAJOR.MINOR.PATCH`).',
        objectives: [
          'Differentiate lightweight refs from full annotated tag objects.',
          'Push release tags intentionally with `git push --tags`.',
        ],
        sections: [
          {
            heading: 'Annotated Tags for Releases',
            body: 'An annotated tag (`git tag -a v1.0.0 -m "Release 1.0"`) creates a real Git tag object in `.git/objects` containing tagger name, date, message, and optional GPG/SSH signature.',
            codeExample: 'git tag -a v1.2.0 -m "Release v1.2.0"\ngit show v1.2.0\ngit push origin v1.2.0',
          },
        ],
        commandsCovered: ['git tag', 'git tag -a', 'git tag -d', 'git show-ref', 'git push --tags'],
        demoPreset: 'basic',
        demoCommands: ['git tag -a v1.0.0 -m "First release"', 'git show-ref', 'git describe --tags'],
        quiz: [
          {
            id: 'q-11-1',
            question: 'Which tag type stores tagger identity, timestamp, and release notes as an object in `.git/objects`?',
            options: ['Lightweight tag', 'Annotated tag (`git tag -a`)', 'Remote branch'],
            correctIndex: 1,
            explanation: 'Annotated tags are full Git objects with metadata and optional cryptographic signatures.',
          },
        ],
      },
    ],
  },
  {
    id: 'mod-12',
    number: '12',
    title: 'Git Search & Debugging',
    difficulty: 'advanced',
    description:
      'Searching working files and history (`git grep`, `git log -S`, `git log -G`), line attribution (`git blame`), binary regression hunting (`git bisect`), and `shortlog`.',
    commands: ['git grep', 'git blame', 'git bisect', 'git log -S', 'git log -G', 'git shortlog', 'git describe'],
    lessons: [
      {
        id: 'mod-12-l1',
        moduleId: 'mod-12',
        title: 'Pickaxe Search, Blame & Binary Bisect',
        durationMinutes: 12,
        summary: 'Track down the exact commit that introduced a bug in logarithmic time.',
        objectives: [
          'Find when a symbol appeared/disappeared using `git log -S`.',
          'Run `git bisect` across commit history in $O(\\log N)$ steps.',
        ],
        sections: [
          {
            heading: 'Binary Search with `git bisect`',
            body: 'Given a known good commit and a broken commit across 1,000 commits, `git bisect` finds the exact culprit commit in at most 10 checks by repeatedly testing the midpoint.',
            codeExample: 'git bisect start\ngit bisect bad HEAD\ngit bisect good v1.0.0\n# test, then mark `git bisect good` or `git bisect bad`\ngit bisect reset',
          },
        ],
        commandsCovered: ['git grep', 'git blame', 'git bisect', 'git log -S', 'git shortlog'],
        demoPreset: 'branched',
        demoCommands: ['git grep port', 'git blame app.ts', 'git shortlog'],
        quiz: [
          {
            id: 'q-12-1',
            question: 'What does `git log -S "authenticate"` search for?',
            options: [
              'Commit messages containing "authenticate"',
              'Commits that added or removed occurrences of the string "authenticate"',
              'Branches named authenticate',
            ],
            correctIndex: 1,
            explanation: 'The `-S` pickaxe option finds commits where the occurrence count of a string changed.',
          },
        ],
      },
    ],
  },
  {
    id: 'mod-13',
    number: '13',
    title: 'Git Internals',
    difficulty: 'expert',
    description:
      'Deep dive into `.git/`, content-addressable Object Database (Blobs, Trees, Commits, Tags), SHA-1 & SHA-256 hashing, Index, Packfiles, Loose objects, Reflogs, Reachability, and GC.',
    commands: ['git cat-file', 'git hash-object', 'git ls-tree', 'git ls-files', 'git rev-parse', 'git show-ref', 'git count-objects', 'git fsck', 'git gc', 'git prune', 'git verify-pack'],
    lessons: [
      {
        id: 'mod-13-l1',
        moduleId: 'mod-13',
        title: 'The Content-Addressable Object Database',
        durationMinutes: 16,
        summary: 'Inspect raw Blobs, Trees, Commits, and SHA-1 hashing using Git plumbing commands.',
        objectives: [
          'Compute exact SHA-1 hashes with `git hash-object`.',
          'Inspect raw object types and contents with `git cat-file` and `git ls-tree`.',
        ],
        sections: [
          {
            heading: 'Four Git Object Types',
            body: 'Git is a content-addressable key-value store: `blob` (file bytes, no filename), `tree` (directory entries mapping filenames + modes to blobs/subtrees), `commit` (tree + parents + author/committer + message), and `tag` (annotated release metadata).',
            codeExample: 'git hash-object -w README.md\ngit cat-file -t HEAD\ngit cat-file -p HEAD\ngit ls-tree HEAD',
          },
          {
            heading: 'Loose Objects, Packfiles & Garbage Collection',
            body: 'New objects are written as zlib-compressed loose files in `.git/objects/xx/yyyy...`. Periodically `git gc` bundles them into delta-compressed `.pack` + `.idx` files and prunes expired unreachable objects.',
          },
        ],
        commandsCovered: ['git cat-file', 'git hash-object', 'git ls-tree', 'git ls-files', 'git rev-parse', 'git count-objects', 'git fsck', 'git gc'],
        demoPreset: 'recovery',
        demoCommands: ['git cat-file -p HEAD', 'git ls-tree HEAD', 'git fsck', 'git count-objects'],
        quiz: [
          {
            id: 'q-13-1',
            question: 'Where does Git store a file’s filename and permissions?',
            options: ['Inside the Blob object header', 'Inside the Tree object entry', 'Inside `.git/HEAD`'],
            correctIndex: 1,
            explanation: 'Blobs store only raw content; Tree objects associate file modes and filenames with blob SHA-1s.',
          },
        ],
      },
    ],
  },
  {
    id: 'mod-14',
    number: '14',
    title: 'Advanced Git Features',
    difficulty: 'expert',
    description:
      'Hooks, Submodules, Worktrees, Bundles, Archives, Notes, Rerere, Sparse Checkout, Partial/Shallow clones, Git LFS, `.gitattributes`, `.gitignore`, and Maintenance.',
    commands: ['git worktree', 'git submodule', 'git bundle', 'git archive', 'git notes', 'git rerere', 'git sparse-checkout', 'git maintenance', 'git lfs', 'git check-ignore', 'git check-attr', 'git clean'],
    lessons: [
      {
        id: 'mod-14-l1',
        moduleId: 'mod-14',
        title: 'Worktrees, Hooks, Rerere & Monorepo Scaling',
        durationMinutes: 14,
        summary: 'Check out multiple branches simultaneously with worktrees and scale huge repos with sparse-checkout and partial clones.',
        objectives: [
          'Use `git worktree` instead of stashing to work on two branches side-by-side.',
          'Debug ignore/attribute rules with `git check-ignore` and `git check-attr`.',
        ],
        sections: [
          {
            heading: 'Parallel Branches with `git worktree`',
            body: '`git worktree add ../hotfix hotfix/login` checks out another branch into a linked working directory sharing the same `.git/objects` store.',
            codeExample: 'git worktree add ../hotfix main\ngit check-ignore -v dist/bundle.js\ngit clean -n',
          },
        ],
        commandsCovered: ['git worktree', 'git clean', 'git check-ignore', 'git rerere', 'git sparse-checkout'],
        demoPreset: 'basic',
        demoCommands: ['touch temp.log', 'git clean -n', 'git clean -f'],
        quiz: [
          {
            id: 'q-14-1',
            question: 'Which command lets you check out two different branches into separate folders sharing one `.git` object store?',
            options: ['git clone --bare', 'git worktree add', 'git stash branch'],
            correctIndex: 1,
            explanation: '`git worktree` attaches additional working trees to a single repository.',
          },
        ],
      },
    ],
  },
  {
    id: 'mod-15',
    number: '15',
    title: 'GitHub & Collaboration',
    difficulty: 'intermediate',
    description:
      'Forking, cloning, Pull Requests, code review workflows, issues, branch protection rules, open-source contribution, team conflict resolution, and GitHub Releases.',
    commands: ['git clone', 'git remote add upstream', 'git fetch upstream', 'git push -u origin'],
    lessons: [
      {
        id: 'mod-15-l1',
        moduleId: 'mod-15',
        title: 'Fork-and-Pull & Code Review Lifecycle',
        durationMinutes: 12,
        summary: 'Contribute cleanly to team and open-source repositories using forks, `upstream`, and protected branches.',
        objectives: [
          'Wire `origin` (your fork) and `upstream` (canonical repo).',
          'Prepare clean Pull Requests that pass branch protection checks.',
        ],
        sections: [
          {
            heading: 'Distinguishing Git vs GitHub Features',
            body: 'Forking, Pull Requests, Issues, and Branch Protection live on GitHub (not inside core Git). Underneath, a PR simply asks a maintainer to merge or rebase your branch commits into their protected base branch.',
            codeExample: 'git remote add upstream https://github.com/original/repo.git\ngit fetch upstream\ngit rebase upstream/main',
          },
        ],
        commandsCovered: ['git remote add', 'git fetch', 'git push -u'],
        demoPreset: 'branched',
        demoCommands: ['git remote -v', 'git fetch origin'],
        quiz: [
          {
            id: 'q-15-1',
            question: 'In a typical open-source fork workflow, what does `upstream` point to?',
            options: ['Your personal fork', 'The original canonical repository', 'Your local stash'],
            correctIndex: 1,
            explanation: 'By convention, `origin` is your fork and `upstream` is the source project repository.',
          },
        ],
      },
    ],
  },
  {
    id: 'mod-16',
    number: '16',
    title: 'Professional Workflows',
    difficulty: 'advanced',
    description:
      'Feature Branch Workflow, Git Flow, GitHub Flow, Trunk-Based Development, Release & Hotfix branches, Conventional Commits, and SemVer.',
    commands: ['git switch -c', 'git merge --no-ff', 'git tag -a'],
    lessons: [
      {
        id: 'mod-16-l1',
        moduleId: 'mod-16',
        title: 'GitHub Flow, Git Flow & Trunk-Based Development',
        durationMinutes: 12,
        summary: 'Choose the right branching model for continuous deployment vs versioned release trains.',
        objectives: [
          'Compare GitHub Flow, Git Flow, and Trunk-Based Development.',
          'Write Conventional Commits (`feat:`, `fix:`, `BREAKING CHANGE:`).',
        ],
        sections: [
          {
            heading: 'Matching Workflow to Delivery Cadence',
            body: 'GitHub Flow uses short-lived feature branches merged via PR directly into deployable `main`. Trunk-Based Development integrates tiny commits behind feature flags daily. Git Flow maintains long-lived `develop`, `release/*`, and `hotfix/*` branches for scheduled software releases.',
          },
        ],
        commandsCovered: ['git switch -c', 'git merge --no-ff', 'git tag -a'],
        demoPreset: 'branched',
        demoCommands: ['git log --oneline --all --graph'],
        quiz: [
          {
            id: 'q-16-1',
            question: 'Which workflow keeps a single continuously deployable `main` branch with short-lived PR branches?',
            options: ['Git Flow', 'GitHub Flow', 'Centralized locking'],
            correctIndex: 1,
            explanation: 'GitHub Flow centers on short-lived feature branches merged back to an always-deployable `main`.',
          },
        ],
      },
    ],
  },
  {
    id: 'mod-17',
    number: '17',
    title: 'Git Security',
    difficulty: 'advanced',
    description:
      'SSH key auth, GPG/SSH signed commits & tags, credential storage, secret leakage prevention, purging leaked secrets from history, and safe force pushes.',
    commands: ['git commit -S', 'git tag -s', 'git push --force-with-lease'],
    lessons: [
      {
        id: 'mod-17-l1',
        moduleId: 'mod-17',
        title: 'Signed Commits, Secret Hygiene & History Scrubbing',
        durationMinutes: 12,
        summary: 'Cryptographically verify authorship and understand why secrets committed once persist in history.',
        objectives: [
          'Sign commits and tags with SSH or GPG keys.',
          'Respond properly when an API key is committed (rotate key FIRST, then scrub history).',
        ],
        sections: [
          {
            heading: 'If You Committed a Secret',
            body: 'Deleting the secret in a new commit leaves it readable in parent commits! Always: 1) Revoke and rotate the credential immediately, 2) Rewrite history with `git filter-repo` (preferred over deprecated `filter-branch`), 3) Force-push cleanly.',
            callout: {
              tone: 'danger',
              title: 'Rotate first, rewrite second',
              text: 'Once pushed to a public remote, assume any secret is compromised and rotate it immediately.',
            },
          },
        ],
        commandsCovered: ['git push --force-with-lease'],
        demoPreset: 'basic',
        demoCommands: ['git log --oneline'],
        quiz: [
          {
            id: 'q-17-1',
            question: 'What is the FIRST mandatory step if you accidentally push an API secret to GitHub?',
            options: [
              'Run `git commit --amend` only',
              'Revoke and rotate the secret immediately, then scrub history',
              'Delete the file in a new commit',
            ],
            correctIndex: 1,
            explanation: 'Simply deleting the file in a new commit leaves the secret in previous commits; revoke/rotate first!',
          },
        ],
      },
    ],
  },
  {
    id: 'mod-18',
    number: '18',
    title: 'Real-World Git Mastery',
    difficulty: 'expert',
    description:
      '12 realistic engineering rescue scenarios: deleted branches, wrong-branch commits, secret leaks, undoing commits, squashing, lost work, conflicts, forks, broken rebases, regressions.',
    commands: ['git reflog', 'git cherry-pick', 'git reset', 'git revert', 'git rebase --abort', 'git bisect'],
    lessons: [
      {
        id: 'mod-18-l1',
        moduleId: 'mod-18',
        title: 'Rescue Playbook & Incident Recovery',
        durationMinutes: 15,
        summary: 'Practice safe recovery diagnostics before touching destructive commands.',
        objectives: [
          'Diagnose repository state with `git status` and `git reflog` before acting.',
          'Apply the safest reversible rescue path for each production incident.',
        ],
        sections: [
          {
            heading: 'Golden Rule of Git Rescue',
            body: 'Stop and inspect before resetting! Create a temporary backup branch (`git branch backup-rescue`) at current HEAD before attempting history recovery or complex rebases.',
            codeExample: 'git reflog\ngit branch recovered-work HEAD@{1}',
          },
        ],
        commandsCovered: ['git reflog', 'git branch', 'git cherry-pick', 'git revert'],
        demoPreset: 'recovery',
        demoCommands: ['git reflog', 'git fsck'],
        quiz: [
          {
            id: 'q-18-1',
            question: 'You accidentally ran `git branch -D feature` before merging. How do you find its tip commit?',
            options: ['git status', 'git reflog', 'git diff'],
            correctIndex: 1,
            explanation: '`git reflog` records where HEAD pointed previously so you can recreate the branch at that commit.',
          },
        ],
      },
    ],
  },
];
