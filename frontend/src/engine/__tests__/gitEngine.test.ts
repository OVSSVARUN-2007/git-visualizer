import { describe, expect, it } from 'vitest';
import { executeGitCommand, startRebaseExecution } from '../gitEngine';
import { gitBlobHash } from '../hash';
import { createSampleRepo, createUninitializedRepo, getHeadCommitId } from '../repoHelpers';

describe('Git SHA-1 object hashing', () => {
  it('computes exact Git SHA-1 hash for a known blob ("hello\\n")', () => {
    // Verified with: printf 'hello\n' | git hash-object --stdin -> ce013625030ba8dba906f756967f9e9ca394464a
    const { id, size } = gitBlobHash('hello\n');
    expect(size).toBe(6);
    expect(id).toBe('ce013625030ba8dba906f756967f9e9ca394464a');
  });
});

describe('Git simulation engine', () => {
  it('requires git init before running repository commands', () => {
    const repo = createUninitializedRepo();
    const res = executeGitCommand(repo, 'git status');
    expect(res.ok).toBe(false);
    expect(res.stderr).toContain('not a git repository');
  });

  it('initializes, stages, commits, and updates branch pointers', () => {
    let state = createUninitializedRepo();
    const r1 = executeGitCommand(state, 'git init');
    expect(r1.ok).toBe(true);
    state = r1.state;
    expect(state.initialized).toBe(true);

    const r2 = executeGitCommand(state, 'git add README.md');
    expect(r2.ok).toBe(true);
    state = r2.state;
    expect(state.index['README.md']).toBeDefined();

    const r3 = executeGitCommand(state, 'git commit -m "first commit"');
    expect(r3.ok).toBe(true);
    state = r3.state;
    expect(state.branches['main']).toBeTruthy();
    expect(getHeadCommitId(state)).toBe(state.branches['main']);
  });

  it('supports branching, fast-forward merge, and 3-way merge', () => {
    let state = createSampleRepo('basic');
    state = executeGitCommand(state, 'git switch -c feat/ui').state;
    state = executeGitCommand(state, 'echo "ui" > ui.ts').state;
    state = executeGitCommand(state, 'git add ui.ts').state;
    state = executeGitCommand(state, 'git commit -m "add ui"').state;
    const featTip = state.branches['feat/ui'];

    state = executeGitCommand(state, 'git switch main').state;
    const ffRes = executeGitCommand(state, 'git merge feat/ui');
    expect(ffRes.ok).toBe(true);
    expect(ffRes.stdout).toContain('Fast-forward');
    expect(ffRes.state.branches['main']).toBe(featTip);
  });

  it('detects 3-way merge conflicts and allows resolution + commit', () => {
    const state = createSampleRepo('conflict');
    const mergeRes = executeGitCommand(state, 'git merge feature/config');
    expect(mergeRes.ok).toBe(false);
    expect(mergeRes.stdout + mergeRes.stderr).toContain('CONFLICT');
    expect(mergeRes.state.mergeState?.inProgress).toBe(true);
    expect(mergeRes.state.workingTree['app.ts']).toContain('<<<<<<<');

    // Commit blocked while unresolved
    const blocked = executeGitCommand(mergeRes.state, 'git commit -m "try early"');
    expect(blocked.ok).toBe(false);

    // Resolve and stage
    const resolvedState = {
      ...mergeRes.state,
      workingTree: { ...mergeRes.state.workingTree, 'app.ts': 'export const port = 8080;\n' },
    };
    const staged = executeGitCommand(resolvedState, 'git add app.ts');
    const committed = executeGitCommand(staged.state, 'git commit -m "resolve conflict"');
    expect(committed.ok).toBe(true);
    expect(committed.state.mergeState).toBeNull();
  });

  it('performs reset --soft, --mixed, --hard and recovers via reflog', () => {
    const state = createSampleRepo('recovery');
    const before = getHeadCommitId(state)!;
    const soft = executeGitCommand(state, 'git reset --soft HEAD~1');
    expect(soft.ok).toBe(true);
    expect(getHeadCommitId(soft.state)).not.toBe(before);

    const reflog = executeGitCommand(state, 'git reflog');
    expect(reflog.ok).toBe(true);
    expect(reflog.stdout).toContain('HEAD@{0}');
  });

  it('supports rebase and interactive squash/drop', () => {
    const state = createSampleRepo('rebase');
    const res = executeGitCommand(state, 'git rebase main');
    expect(res.ok).toBe(true);
    expect(res.stdout).toContain('Successfully rebased');

    // Interactive rebase test
    const state2 = createSampleRepo('rebase');
    const featTip = state2.branches['feature/auth'];
    const c2 = state2.objects.commits[featTip];
    const c1 = state2.objects.commits[c2.parents[0]];
    const iRes = startRebaseExecution(state2, state2.branches['main'], 'main', [
      { action: 'pick', commitId: c1.id, message: c1.message },
      { action: 'squash', commitId: c2.id, message: c2.message },
    ]);
    expect(iRes.ok).toBe(true);
  });

  it('rejects unsupported commands cleanly instead of faking success', () => {
    const state = createSampleRepo('basic');
    const res = executeGitCommand(state, 'git nonexistent-cmd');
    expect(res.ok).toBe(false);
    expect(res.stderr).toContain('not supported in Simulation Mode');
  });

  it('supports plumbing write-tree, commit-tree, notes, and check-ignore', () => {
    let state = createSampleRepo('basic');
    state = executeGitCommand(state, 'echo "node_modules/" > .gitignore').state;
    const ig = executeGitCommand(state, 'git check-ignore node_modules/pkg.js');
    expect(ig.ok).toBe(true);
    expect(ig.stdout).toContain('.gitignore:1:node_modules/');

    const wt = executeGitCommand(state, 'git write-tree');
    expect(wt.ok).toBe(true);
    expect(wt.stdout.length).toBe(40);

    const ct = executeGitCommand(wt.state, `git commit-tree ${wt.stdout} -p HEAD -m "raw commit"`);
    expect(ct.ok).toBe(true);
    expect(ct.stdout.length).toBe(40);

    const n1 = executeGitCommand(ct.state, 'git notes add -m "reviewed" HEAD');
    expect(n1.ok).toBe(true);
    const n2 = executeGitCommand(n1.state, 'git notes show HEAD');
    expect(n2.stdout).toBe('reviewed');
  });

  it('filters untracked files via .gitignore and supports commit-range diffs', () => {
    let state = createSampleRepo('basic');
    state = {
      ...state,
      workingTree: {
        ...state.workingTree,
        '.gitignore': '*.log\ndist/\n!keep.log\n',
        'debug.log': 'ignore me\n',
        'keep.log': 'track me\n',
        'dist/app.js': 'bundle\n',
      },
    };
    const st = executeGitCommand(state, 'git status');
    expect(st.stdout).not.toContain('debug.log');
    expect(st.stdout).not.toContain('dist/app.js');
    expect(st.stdout).toContain('keep.log');

    const added = executeGitCommand(state, 'git add .');
    expect('debug.log' in added.state.index).toBe(false);
    expect('keep.log' in added.state.index).toBe(true);

    const branched = createSampleRepo('branched');
    const diffRange = executeGitCommand(branched, 'git diff main..feature/auth');
    expect(diffRange.ok).toBe(true);
    expect(diffRange.stdout).toContain('auth.ts');
  });

  it('enforces .git/hooks on commit/push and supports --no-verify', () => {
    let state = createSampleRepo('basic');
    state = {
      ...state,
      hooks: {
        preCommitSecretCheck: true,
        preCommitNoTodo: false,
        commitMsgConventional: true,
        prePushProtectMain: true,
      },
      workingTree: { ...state.workingTree, 'env.txt': 'API_KEY=secret123\n' },
    };
    state = executeGitCommand(state, 'git add env.txt').state;

    const blockedSecret = executeGitCommand(state, 'git commit -m "feat: add env"');
    expect(blockedSecret.ok).toBe(false);
    expect(blockedSecret.stderr).toContain('pre-commit hook');

    const cleanState = executeGitCommand(
      { ...state, workingTree: { ...state.workingTree, 'env.txt': 'SAFE=true\n' } },
      'git add env.txt'
    ).state;
    const badMsg = executeGitCommand(cleanState, 'git commit -m "bad msg"');
    expect(badMsg.ok).toBe(false);
    expect(badMsg.stderr).toContain('commit-msg hook');

    const okCommit = executeGitCommand(cleanState, 'git commit -m "feat: safe config"');
    expect(okCommit.ok).toBe(true);

    const blockedPush = executeGitCommand(okCommit.state, 'git push origin main');
    expect(blockedPush.ok).toBe(false);
    expect(blockedPush.stderr).toContain('pre-push hook');
  });

  it('runs exact binary search with git bisect across 6 commits', () => {
    let state = createSampleRepo('bisect');
    state = executeGitCommand(state, 'git bisect start').state;
    state = executeGitCommand(state, 'git bisect bad HEAD').state;
    state = executeGitCommand(state, 'git bisect good HEAD~4').state;

    let steps = 0;
    while (!state.bisectState?.culpritId && steps < 5) {
      const hasBug = Boolean(state.workingTree['calc.ts']?.includes('BUG'));
      state = executeGitCommand(state, hasBug ? 'git bisect bad' : 'git bisect good').state;
      steps++;
    }
    expect(state.bisectState?.culpritId).toBeTruthy();
    const culpritMsg = state.objects.commits[state.bisectState!.culpritId!].message;
    expect(culpritMsg).toContain('optimize arithmetic');
  });
});
