from sqlalchemy.orm import Session

from app.db.models import Achievement, Command, LearningModule, PracticeChallenge

SEED_MODULES = [
    ("mod-01", "01", "Introduction to Git", "beginner", "Version control fundamentals, DVCS vs CVCS, Git vs GitHub/GitLab/Bitbucket, and help system.", 1),
    ("mod-02", "02", "Git Fundamentals", "beginner", "Three-Stage Architecture, Working Directory, Index, Snapshots, HEAD, and object database.", 2),
    ("mod-03", "03", "Configuration & Identity", "beginner", "System, global, and local config scopes, precedence, aliases, and credential helpers.", 3),
    ("mod-04", "04", "Tracking & Commits", "beginner", "File lifecycle states, atomic commits, --amend, and partial staging.", 4),
    ("mod-05", "05", "Branching", "intermediate", "Branch pointers, HEAD vs detached HEAD, switching, deleting, and merge-base.", 5),
    ("mod-06", "06", "Merging", "intermediate", "Fast-forward vs three-way merge, --no-ff, --ff-only, --squash, and conflicts.", 6),
    ("mod-07", "07", "Remote Repositories", "intermediate", "Remotes, origin vs upstream, fetch vs pull, push, and --force-with-lease.", 7),
    ("mod-08", "08", "Rebasing", "intermediate", "Commit replay, interactive rebase, squashing, conflicts, and the Golden Rule.", 8),
    ("mod-09", "09", "Reset, Revert & Recovery", "advanced", "Soft/mixed/hard reset, safe revert, restore, cherry-pick, and reflog recovery.", 9),
    ("mod-10", "10", "Stashing & Temporary Work", "intermediate", "Stashing tracked & untracked work, apply vs pop, named stashes.", 10),
    ("mod-11", "11", "Tags & Releases", "intermediate", "Lightweight vs annotated tags, SemVer, and release publishing.", 11),
    ("mod-12", "12", "Git Search & Debugging", "advanced", "Pickaxe search (-S/-G), git grep, git blame, and binary bisect.", 12),
    ("mod-13", "13", "Git Internals", "expert", "Object DB (blobs, trees, commits, tags), SHA-1/SHA-256, packfiles, reachability, and GC.", 13),
    ("mod-14", "14", "Advanced Git Features", "expert", "Hooks, submodules, worktrees, bundles, archives, notes, rerere, and sparse-checkout.", 14),
    ("mod-15", "15", "GitHub & Collaboration", "intermediate", "Forking, Pull Requests, code review, branch protection, and releases.", 15),
    ("mod-16", "16", "Professional Workflows", "advanced", "GitHub Flow, Git Flow, Trunk-Based Development, and Conventional Commits.", 16),
    ("mod-17", "17", "Git Security", "advanced", "SSH keys, signed commits/tags, secret hygiene, and safe history scrubbing.", 17),
    ("mod-18", "18", "Real-World Git Mastery", "expert", "12 realistic engineering rescue scenarios with guided and practice modes.", 18),
]

SEED_ACHIEVEMENTS = [
    ("first-commit", "First Snapshot", "Complete your first lesson or challenge", 50),
    ("command-explorer", "CLI Navigator", "Study 10 or more Git commands", 75),
    ("dag-architect", "DAG Architect", "Complete 3 or more Practice Arena challenges", 150),
    ("incident-responder", "Incident Responder", "Solve 3 Real-World Git Mastery scenarios", 200),
    ("git-master", "Gitverse Master", "Complete all 18 curriculum modules", 500),
]

SEED_CHALLENGES = [
    ("ch-init-commit", "Initialize & Record First Snapshot", "beginner", "Fundamentals", 100, "New directory with README.md.", "Initialize repo, stage README.md, and commit.", "empty"),
    ("ch-branch-switch", "Create & Work on a Feature Branch", "beginner", "Branching", 150, "Keep main stable.", "Create feature/docs, add GUIDE.md, commit.", "basic"),
    ("ch-stage-selective", "Amend Commit & Clean Working Tree", "beginner", "Commits", 120, "Refine latest commit.", "Update README.md, stage, and amend message.", "basic"),
    ("ch-merge-conflict", "Resolve a 3-Way Merge Conflict", "intermediate", "Merging", 250, "Colliding edits in app.ts.", "Merge feature/config, remove conflict markers, and commit.", "conflict"),
    ("ch-stash-switch", "Stash WIP & Context Switch", "intermediate", "Stashing", 200, "Switch branches with dirty tree.", "Stash WIP, switch to feature/auth, return, pop stash.", "branched"),
    ("ch-cherry-pick", "Cherry-Pick a Targeted Auth Commit", "intermediate", "Branching", 220, "Urgent single commit port.", "Cherry-pick feature/auth tip onto main.", "branched"),
    ("ch-safe-revert", "Safely Revert a Pushed Commit", "advanced", "Recovery", 300, "Undo public commit safely.", "Run git revert HEAD on main.", "branched"),
    ("ch-rebase-linear", "Linearize History with Rebase", "advanced", "Rebasing", 350, "Diverged feature/auth branch.", "Rebase feature/auth cleanly onto main.", "rebase"),
    ("ch-reflog-rescue", "Rescue a Lost Hotfix via Reflog", "expert", "Recovery", 500, "Accidental reset --hard HEAD~1.", "Use git reflog to recover lost commit onto rescue/hotfix.", "recovery"),
    ("ch-plumbing-commit", "Craft a Commit Using Plumbing Commands", "expert", "Internals", 550, "Inspect internal commit pipeline.", "Stage plumbing.txt via update-index and run write-tree.", "basic"),
]

SEED_COMMANDS = [
    ("git-init", "git init", "porcelain", "Local repository", "beginner", "Create an empty Git repository or reinitialize an existing one.", "git init [-b <branch>] [<directory>]"),
    ("git-status", "git status", "porcelain", "Local repository", "beginner", "Show the working tree status compared to Index and HEAD.", "git status [-s | --short]"),
    ("git-add", "git add", "porcelain", "Local repository", "beginner", "Add file contents to the Staging Area (Index).", "git add [-A | -u | -p] <pathspec>..."),
    ("git-commit", "git commit", "porcelain", "Local repository", "beginner", "Record changes from the Index to the repository.", "git commit [-m <msg>] [--amend] [-a]"),
    ("git-branch", "git branch", "porcelain", "Branching", "beginner", "List, create, rename, or delete branches.", "git branch [-a | -r | -d | -D] [<name>]"),
    ("git-switch", "git switch", "porcelain", "Branching", "beginner", "Switch branches or create and switch in one step.", "git switch [-c <new-branch>] <branch>"),
    ("git-merge", "git merge", "porcelain", "Branching", "intermediate", "Join two or more development histories together.", "git merge [--no-ff | --ff-only | --squash | --abort] <commit>"),
    ("git-rebase", "git rebase", "porcelain", "Branching", "advanced", "Reapply commits on top of another base tip.", "git rebase [-i] [--continue | --abort] <upstream>"),
    ("git-reset", "git reset", "porcelain", "Recovery", "advanced", "Reset current HEAD (and optionally Index/Working Tree) to a commit.", "git reset [--soft | --mixed | --hard] [<commit>]"),
    ("git-revert", "git revert", "porcelain", "Recovery", "intermediate", "Revert commits safely by creating inverse commits.", "git revert <commit>"),
    ("git-reflog", "git reflog", "porcelain", "Recovery", "advanced", "Inspect local HEAD and branch pointer movement log.", "git reflog [show]"),
    ("git-cat-file", "git cat-file", "plumbing", "Internals", "expert", "Inspect raw object type, size, or contents from .git/objects.", "git cat-file (-t | -s | -p) <object>"),
    ("git-hash-object", "git hash-object", "plumbing", "Internals", "expert", "Compute SHA-1 object ID and optionally write blob.", "git hash-object [-w] <file>"),
    ("git-write-tree", "git write-tree", "plumbing", "Internals", "expert", "Create a Tree object from the current Index.", "git write-tree"),
    ("git-commit-tree", "git commit-tree", "plumbing", "Internals", "expert", "Create a new Commit object from a Tree SHA.", "git commit-tree <tree> [-p <parent>] [-m <msg>]"),
]


def seed_initial_catalog(db: Session) -> None:
    if db.query(LearningModule).count() == 0:
        for mod_id, number, title, difficulty, desc, sort_order in SEED_MODULES:
            db.add(
                LearningModule(
                    id=mod_id,
                    number=number,
                    title=title,
                    difficulty=difficulty,
                    description=desc,
                    sort_order=sort_order,
                )
            )

    if db.query(Achievement).count() == 0:
        for ach_id, name, desc, xp_bonus in SEED_ACHIEVEMENTS:
            db.add(Achievement(id=ach_id, name=name, description=desc, xp_bonus=xp_bonus))

    existing_challenges = {c.id for c in db.query(PracticeChallenge.id).all()}
    for ch_id, title, diff, cat, xp, scenario, obj, preset in SEED_CHALLENGES:
        if ch_id not in existing_challenges:
            db.add(
                PracticeChallenge(
                    id=ch_id,
                    title=title,
                    difficulty=diff,
                    category=cat,
                    xp_reward=xp,
                    scenario=scenario,
                    objective=obj,
                    preset_key=preset,
                )
            )

    existing_cmds = {c.id for c in db.query(Command.id).all()}
    for cmd_id, name, kind, cat, diff, purpose, syntax in SEED_COMMANDS:
        if cmd_id not in existing_cmds:
            db.add(
                Command(
                    id=cmd_id,
                    name=name,
                    kind=kind,
                    category=cat,
                    difficulty=diff,
                    purpose=purpose,
                    detailed_explanation=purpose,
                    syntax=syntax,
                    internal_behavior="Grounded in official Git CLI reference.",
                )
            )

    db.commit()
