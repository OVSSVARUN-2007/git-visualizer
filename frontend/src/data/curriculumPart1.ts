import type { CurriculumModule } from './types';

export const MODULES_01_09: CurriculumModule[] = [
  {
    id: 'mod-01',
    number: '01',
    title: 'Introduction to Git',
    difficulty: 'beginner',
    description:
      'Version control fundamentals, centralized vs distributed VCS, Git vs GitHub/GitLab/Bitbucket, architecture, installation, and help system.',
    commands: ['git --version', 'git help', 'git config', 'git --help'],
    lessons: [
      {
        id: 'mod-01-l1',
        moduleId: 'mod-01',
        title: 'Why Version Control & Distributed Git',
        durationMinutes: 8,
        summary: 'Understand why snapshots and distributed history replace fragile manual file copies.',
        objectives: [
          'Distinguish centralized (CVCS) from distributed (DVCS) version control.',
          'Separate Git (local DVCS engine) from hosting platforms (GitHub, GitLab, Bitbucket).',
        ],
        sections: [
          {
            heading: 'What is Version Control?',
            body: 'Version control records changes to files over time so you can inspect who changed what, revert broken edits, and collaborate concurrently without overwriting teammates.',
          },
          {
            heading: 'Centralized vs Distributed',
            body: 'Centralized systems (SVN, Perforce) store history on a single server. Git is distributed: every clone contains the full commit DAG and object database locally, enabling offline commits, instant branching, and cryptographic integrity.',
          },
          {
            heading: 'Git vs GitHub, GitLab, and Bitbucket',
            body: 'Git is the open-source CLI tool created by Linus Torvalds in 2005. GitHub, GitLab, and Bitbucket are web hosting platforms built around Git that add Pull/Merge Requests, issue tracking, permissions, and CI/CD.',
          },
        ],
        commandsCovered: ['git --version', 'git help', 'git --help'],
        demoPreset: 'basic',
        demoCommands: ['git --version', 'git help'],
        quiz: [
          {
            id: 'q-01-1',
            question: 'What makes Git a distributed version control system?',
            options: [
              'It requires constant internet access to commit.',
              'Every clone holds a complete copy of the repository history and object database.',
              'It stores diffs only on a central server.',
            ],
            correctIndex: 1,
            explanation: 'Every Git clone is a full repository with its own object store and commit DAG.',
          },
        ],
      },
      {
        id: 'mod-01-l2',
        moduleId: 'mod-01',
        title: 'Installation, Setup & Help System',
        durationMinutes: 6,
        summary: 'Install Git across Windows, macOS, and Linux and navigate offline documentation.',
        objectives: [
          'Verify installed Git version.',
          'Look up built-in manuals with `git help <verb>`.',
        ],
        sections: [
          {
            heading: 'Installing Git',
            body: 'Linux: `sudo apt install git` or `dnf install git`. macOS: `xcode-select --install` or `brew install git`. Windows: Git for Windows (`winget install Git.Git`).',
            codeExample: 'git --version\ngit help commit',
          },
        ],
        commandsCovered: ['git --version', 'git help', 'git config'],
        demoPreset: 'empty',
        demoCommands: ['git --version', 'git config --list'],
        quiz: [
          {
            id: 'q-01-2',
            question: 'Which command opens the manual page for `git rebase`?',
            options: ['git doc rebase', 'git help rebase', 'git info rebase'],
            correctIndex: 1,
            explanation: '`git help <command>` (or `git <command> --help`) displays the official documentation.',
          },
        ],
      },
    ],
  },
  {
    id: 'mod-02',
    number: '02',
    title: 'Git Fundamentals',
    difficulty: 'beginner',
    description:
      'Master the Three-Stage Architecture: Working Directory, Staging Area (Index), Local Repository, Commits, HEAD, and Snapshots.',
    commands: ['git init', 'git clone', 'git status', 'git add', 'git commit', 'git log', 'git show', 'git diff', 'git diff --cached', 'git rm', 'git mv'],
    lessons: [
      {
        id: 'mod-02-l1',
        moduleId: 'mod-02',
        title: 'The Three-Stage Architecture & First Commit',
        durationMinutes: 12,
        summary: 'See how files move from Working Directory to Index to immutable Commit snapshots.',
        objectives: [
          'Initialize a repository with `git init`.',
          'Stage files selectively with `git add` and inspect differences with `git diff` and `git diff --cached`.',
          'Record a snapshot with `git commit`.',
        ],
        sections: [
          {
            heading: 'Snapshots, Not Deltas',
            body: 'Unlike older VCS tools that store per-file patch lists, Git treats each commit as a snapshot of the entire project tree. Unchanged files simply point to the existing blob SHA-1.',
          },
          {
            heading: 'Working Directory, Index, and Repository',
            body: '1) Working Directory: editable files on disk. 2) Index (`.git/index`): the binary staging area holding the exact tree you will commit next. 3) Local Repo (`.git/objects`): immutable content-addressed snapshots.',
            codeExample: 'git init\ngit status\ngit add README.md\ngit diff --cached\ngit commit -m "chore: initial commit"',
          },
        ],
        commandsCovered: ['git init', 'git status', 'git add', 'git commit', 'git diff', 'git diff --cached'],
        demoPreset: 'empty',
        demoCommands: ['git status', 'git add README.md', 'git commit -m "Initial commit"', 'git log --oneline'],
        quiz: [
          {
            id: 'q-02-1',
            question: 'Which command shows changes currently staged in the Index compared to HEAD?',
            options: ['git diff', 'git diff --cached', 'git status -v'],
            correctIndex: 1,
            explanation: '`git diff --cached` (or `--staged`) compares the Staging Area against the last commit (HEAD).',
          },
        ],
      },
      {
        id: 'mod-02-l2',
        moduleId: 'mod-02',
        title: 'Cloning, Inspecting, Removing & Moving Files',
        durationMinutes: 10,
        summary: 'Use `git clone`, `git show`, `git rm`, and `git mv` cleanly.',
        objectives: [
          'Inspect commit snapshots using `git show`.',
          'Untrack or remove files cleanly with `git rm` and rename with `git mv`.',
        ],
        sections: [
          {
            heading: 'Inspecting & Managing Tracked Paths',
            body: '`git show <rev>` prints commit metadata and the patch against its parent. `git rm --cached <file>` removes a file from the Index without deleting it from your disk.',
            codeExample: 'git clone https://github.com/org/repo.git\ngit show HEAD\ngit mv old.ts new.ts',
          },
        ],
        commandsCovered: ['git clone', 'git log', 'git show', 'git rm', 'git mv'],
        demoPreset: 'basic',
        demoCommands: ['git log --oneline', 'git show HEAD'],
        quiz: [
          {
            id: 'q-02-2',
            question: 'How do you stop tracking a file in Git while keeping the file on your local disk?',
            options: ['git rm <file>', 'git rm --cached <file>', 'rm <file>'],
            correctIndex: 1,
            explanation: '`git rm --cached` removes the path from the Index only, preserving the Working Directory file.',
          },
        ],
      },
    ],
  },
  {
    id: 'mod-03',
    number: '03',
    title: 'Configuration & Identity',
    difficulty: 'beginner',
    description:
      'System, Global, and Local configuration scopes, precedence rules, aliases, default branch naming, editors, and credential helpers.',
    commands: ['git config', 'git config --global', 'git config --local', 'git config --list', 'git config --show-origin', 'git config --unset', 'git config --edit'],
    lessons: [
      {
        id: 'mod-03-l1',
        moduleId: 'mod-03',
        title: 'Config Precedence, Identity & Aliases',
        durationMinutes: 8,
        summary: 'Configure author identity across scopes and inspect where every setting originates.',
        objectives: [
          'Understand System < Global < Local < Worktree precedence.',
          'Create ergonomic Git aliases and set `init.defaultBranch`.',
        ],
        sections: [
          {
            heading: 'Configuration Precedence',
            body: 'Git reads `/etc/gitconfig` (system), `~/.gitconfig` (global), and `.git/config` (local) in order. More specific scopes override broader scopes. Use `--show-origin` to trace any key.',
            codeExample: 'git config --global user.name "Ada Lovelace"\ngit config --global init.defaultBranch main\ngit config --global alias.st "status -sb"\ngit config --list --show-origin',
          },
        ],
        commandsCovered: ['git config', 'git config --global', 'git config --local', 'git config --list', 'git config --show-origin', 'git config --unset'],
        demoPreset: 'basic',
        demoCommands: ['git config --list --show-origin', 'git config alias.st "status -s"', 'git st'],
        quiz: [
          {
            id: 'q-03-1',
            question: 'If `user.email` is set in both `--global` and `--local`, which value does Git use in that repository?',
            options: ['Global always wins', 'Local (.git/config) overrides Global', 'Git throws a conflict error'],
            correctIndex: 1,
            explanation: 'Repository-local config (`.git/config`) has higher precedence than user-global and system configs.',
          },
        ],
      },
    ],
  },
  {
    id: 'mod-04',
    number: '04',
    title: 'Tracking & Commits',
    difficulty: 'beginner',
    description:
      'File lifecycle states (untracked, modified, staged, committed), atomic commits, `--amend`, author vs committer metadata, and partial staging.',
    commands: ['git add', 'git add -p', 'git commit', 'git commit -m', 'git commit --amend', 'git status', 'git diff', 'git diff --staged', 'git log', 'git show'],
    lessons: [
      {
        id: 'mod-04-l1',
        moduleId: 'mod-04',
        title: 'File Lifecycle & Amending Commits',
        durationMinutes: 10,
        summary: 'Write clear atomic commits, distinguish author vs committer, and safely amend unpushed commits.',
        objectives: [
          'Trace files across Untracked, Unmodified, Modified, and Staged states.',
          'Fix the latest commit snapshot or message with `git commit --amend`.',
        ],
        sections: [
          {
            heading: 'How `git commit --amend` Actually Works',
            body: 'Amending does NOT mutate the old commit in place—objects are immutable in Git. Instead, Git creates a brand-new commit with a new SHA-1 pointing to the same parent(s), then moves the current branch pointer.',
            callout: {
              tone: 'warning',
              title: 'Do not amend shared commits',
              text: 'Because `--amend` replaces the commit SHA-1, amending commits you already pushed forces collaborators to reconcile diverged history.',
            },
          },
        ],
        commandsCovered: ['git add', 'git commit --amend', 'git diff --staged', 'git show'],
        demoPreset: 'basic',
        demoCommands: ['echo "v2" >> README.md', 'git add README.md', 'git commit --amend -m "feat: add env config + docs"'],
        quiz: [
          {
            id: 'q-04-1',
            question: 'What happens to the SHA-1 hash when you run `git commit --amend`?',
            options: [
              'The SHA-1 stays identical.',
              'Git generates a new commit object with a new SHA-1.',
              'Only the tree hash changes.',
            ],
            correctIndex: 1,
            explanation: 'Commit objects are immutable; amending creates a new commit object and updates the branch ref.',
          },
        ],
      },
    ],
  },
  {
    id: 'mod-05',
    number: '05',
    title: 'Branching',
    difficulty: 'intermediate',
    description:
      'Lightweight 41-byte branch pointers, HEAD vs detached HEAD, creating, switching, deleting branches, remote-tracking branches, and `merge-base`.',
    commands: ['git branch', 'git branch -a', 'git branch -r', 'git branch -d', 'git branch -D', 'git switch', 'git switch -c', 'git checkout', 'git checkout -b', 'git merge-base'],
    lessons: [
      {
        id: 'mod-05-l1',
        moduleId: 'mod-05',
        title: 'Branch Pointers & Detached HEAD',
        durationMinutes: 12,
        summary: 'See why Git branches are cheap movable pointers and what Detached HEAD really means.',
        objectives: [
          'Create and switch branches with modern `git switch -c`.',
          'Recognize and recover from Detached HEAD state.',
        ],
        sections: [
          {
            heading: 'What is a Branch?',
            body: 'In Git, a branch is just a 41-byte text file in `.git/refs/heads/` containing a 40-character SHA-1 commit hash + newline. Creating a branch does not copy any files.',
          },
          {
            heading: 'HEAD and Detached HEAD',
            body: 'Normally `HEAD` contains `ref: refs/heads/main`. When you check out a raw commit SHA or tag directly, `HEAD` holds the commit hash itself—Detached HEAD. Any new commits made there have no branch name until you create one.',
            codeExample: 'git switch -c feature/payments\ngit branch -a\ngit merge-base main feature/auth',
          },
        ],
        commandsCovered: ['git branch', 'git switch', 'git switch -c', 'git branch -d', 'git branch -D', 'git merge-base'],
        demoPreset: 'branched',
        demoCommands: ['git branch -a', 'git switch feature/auth', 'git merge-base main feature/auth'],
        quiz: [
          {
            id: 'q-05-1',
            question: 'What is stored inside `.git/refs/heads/main`?',
            options: [
              'A full copy of every file on main',
              'The 40-character SHA-1 hash of the tip commit of main',
              'A list of all commits on main',
            ],
            correctIndex: 1,
            explanation: 'A branch reference is simply a pointer file holding a single commit object ID.',
          },
        ],
      },
    ],
  },
  {
    id: 'mod-06',
    number: '06',
    title: 'Merging',
    difficulty: 'intermediate',
    description:
      'Fast-forward vs three-way merge, `--no-ff`, `--ff-only`, `--squash`, merge conflicts, resolution workflow, and aborting merges.',
    commands: ['git merge', 'git merge --no-ff', 'git merge --ff-only', 'git merge --squash', 'git merge --abort', 'git mergetool'],
    lessons: [
      {
        id: 'mod-06-l1',
        moduleId: 'mod-06',
        title: 'Fast-Forward vs Three-Way Merge',
        durationMinutes: 12,
        summary: 'Visualize pointer fast-forwards, 2-parent merge commits, and squash merges.',
        objectives: [
          'Predict when Git performs a fast-forward vs a three-way merge.',
          'Use `--no-ff` to preserve feature topology or `--squash` for a single commit.',
        ],
        sections: [
          {
            heading: 'Three-Way Merge via Common Ancestor',
            body: 'When two branches diverge, Git locates their lowest common ancestor (`merge-base`), compares both branch tips against that ancestor, and records a new merge commit with two parents.',
          },
          {
            heading: 'Conflict Markers & Aborting',
            body: 'If both branches edit the same lines differently, Git pauses the merge and writes `<<<<<<<`, `=======`, `>>>>>>>` markers. Edit the file, `git add`, and `git commit`—or back out safely with `git merge --abort`.',
          },
        ],
        commandsCovered: ['git merge', 'git merge --no-ff', 'git merge --ff-only', 'git merge --squash', 'git merge --abort'],
        demoPreset: 'branched',
        demoCommands: ['git merge feature/auth', 'git log --oneline --graph'],
        quiz: [
          {
            id: 'q-06-1',
            question: 'Which flag guarantees Git fails instead of creating a merge commit if branches diverged?',
            options: ['--no-ff', '--ff-only', '--squash'],
            correctIndex: 1,
            explanation: '`--ff-only` permits only fast-forward updates and aborts if a 3-way merge commit is needed.',
          },
        ],
      },
    ],
  },
  {
    id: 'mod-07',
    number: '07',
    title: 'Remote Repositories',
    difficulty: 'intermediate',
    description:
      'Remotes, origin vs upstream, remote-tracking branches (`origin/main`), fetch vs pull, pushing with `-u`, `--force-with-lease`, SSH vs HTTPS.',
    commands: ['git remote', 'git remote -v', 'git remote add', 'git remote remove', 'git remote rename', 'git fetch', 'git pull', 'git push', 'git push -u', 'git push --force-with-lease', 'git ls-remote'],
    lessons: [
      {
        id: 'mod-07-l1',
        moduleId: 'mod-07',
        title: 'Fetch vs Pull & Safe Pushing',
        durationMinutes: 12,
        summary: 'Keep local work synchronized safely with `fetch`, `pull --rebase`, and `--force-with-lease`.',
        objectives: [
          'Distinguish `git fetch` (safe metadata/object download) from `git pull` (fetch + merge/rebase).',
          'Explain why `--force-with-lease` is safer than `--force`.',
        ],
        sections: [
          {
            heading: 'Why `--force-with-lease` Matters',
            body: '`git push --force` blindly overwrites the remote branch, even if a teammate pushed commits you have not seen. `--force-with-lease` checks that the remote tip still matches your local `origin/<branch>` tracking ref before overwriting.',
            callout: {
              tone: 'danger',
              title: 'Never force-push shared `main`',
              text: 'Rewriting history on shared integration branches breaks collaborators’ local histories.',
            },
          },
        ],
        commandsCovered: ['git remote -v', 'git fetch', 'git pull', 'git push', 'git push --force-with-lease', 'git ls-remote'],
        demoPreset: 'branched',
        demoCommands: ['git remote -v', 'git fetch origin', 'git push origin main'],
        quiz: [
          {
            id: 'q-07-1',
            question: 'What does `git fetch origin` modify?',
            options: [
              'Your working directory files immediately',
              'Remote-tracking branches like `origin/main` without touching local branches or working files',
              'Your local `main` branch pointer directly',
            ],
            correctIndex: 1,
            explanation: '`git fetch` downloads objects and updates `refs/remotes/*` safely without altering your working tree.',
          },
        ],
      },
    ],
  },
  {
    id: 'mod-08',
    number: '08',
    title: 'Rebasing',
    difficulty: 'intermediate',
    description:
      'Replaying commits onto a new base, Rebase vs Merge, Interactive Rebase (`pick`, `reword`, `edit`, `squash`, `drop`), conflicts, and the Golden Rule.',
    commands: ['git rebase', 'git rebase -i', 'git rebase --continue', 'git rebase --abort', 'git rebase --skip', 'git pull --rebase'],
    lessons: [
      {
        id: 'mod-08-l1',
        moduleId: 'mod-08',
        title: 'Commit Replay & The Golden Rule of Rebasing',
        durationMinutes: 14,
        summary: 'Understand how rebase creates brand-new commits with new hashes and why public history must not be rebased.',
        objectives: [
          'Compare linear rebased history with merge topology.',
          'Clean up feature commits using interactive rebase (`squash`, `reword`, `drop`).',
        ],
        sections: [
          {
            heading: 'How Rebase Works Internally',
            body: 'Rebase finds the common ancestor, extracts the diff of each commit on your branch, checks out the new target base, and applies each patch sequentially—generating brand-new commit SHA-1 IDs.',
          },
          {
            heading: 'The Golden Rule of Rebasing',
            body: 'Never rebase commits that exist outside your repository and that others may have based work on. Rewriting shared history forces duplicate commits and painful reconciliations.',
            callout: {
              tone: 'danger',
              title: 'Golden Rule',
              text: 'Rebase local unpushed feature branches freely; never rebase shared `main` or public branches.',
            },
          },
        ],
        commandsCovered: ['git rebase', 'git rebase -i', 'git rebase --continue', 'git rebase --abort'],
        demoPreset: 'rebase',
        demoCommands: ['git rebase main', 'git log --oneline --graph'],
        quiz: [
          {
            id: 'q-08-1',
            question: 'After rebasing `feature` onto `main`, what happens to the replayed commits?',
            options: [
              'They keep their exact original SHA-1 hashes.',
              'They get new SHA-1 hashes because their parent commit and tree changed.',
              'They are deleted from the object database immediately.',
            ],
            correctIndex: 1,
            explanation: 'Changing a commit’s parent changes its commit content, producing a brand-new SHA-1 hash.',
          },
        ],
      },
    ],
  },
  {
    id: 'mod-09',
    number: '09',
    title: 'Reset, Revert & Recovery',
    difficulty: 'advanced',
    description:
      'Soft vs Mixed vs Hard reset, safe `git revert`, `git restore`, `git cherry-pick`, `git reflog`, and recovering unreachable commits.',
    commands: ['git reset', 'git reset --soft', 'git reset --mixed', 'git reset --hard', 'git revert', 'git reflog', 'git restore', 'git restore --staged', 'git cherry-pick'],
    lessons: [
      {
        id: 'mod-09-l1',
        moduleId: 'mod-09',
        title: 'Reset Modes, Revert & Reflog Recovery',
        durationMinutes: 15,
        summary: 'Know exactly what `--soft`, `--mixed`, and `--hard` touch and how `git reflog` rescues lost commits.',
        objectives: [
          'Contrast `reset` (moves branch pointer) vs `revert` (adds inverse commit).',
          'Recover a commit lost after `git reset --hard` using `git reflog`.',
        ],
        sections: [
          {
            heading: 'The Three Reset Modes',
            body: '`--soft`: moves HEAD/branch only (Index & Working Tree untouched). `--mixed` (default): moves HEAD/branch and resets Index (Working Tree kept). `--hard`: resets HEAD/branch, Index, AND Working Tree!',
            callout: {
              tone: 'danger',
              title: 'Destructive Warning: `git reset --hard`',
              text: '`--hard` permanently destroys uncommitted Working Directory changes (they were never in `.git/objects`). Committed changes remain recoverable via `git reflog` until GC.',
            },
          },
        ],
        commandsCovered: ['git reset --soft', 'git reset --mixed', 'git reset --hard', 'git revert', 'git reflog', 'git cherry-pick'],
        demoPreset: 'recovery',
        demoCommands: ['git reflog', 'git show HEAD@{1}'],
        quiz: [
          {
            id: 'q-09-1',
            question: 'Which command safely undoes a commit that was already pushed to a shared branch?',
            options: ['git reset --hard HEAD~1', 'git revert <commit>', 'git branch -D main'],
            correctIndex: 1,
            explanation: '`git revert` records a new inverse commit instead of rewriting shared history.',
          },
        ],
      },
    ],
  },
];
