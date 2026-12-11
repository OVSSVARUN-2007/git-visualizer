import { gitBlobHash, gitObjectHash } from './hash';
import type {
  ConflictFile,
  FileStatus,
  GitCommit,
  GitRepoState,
  GitTreeEntry,
} from './types';

export function cloneState(state: GitRepoState): GitRepoState {
  return structuredClone(state);
}

export function createUninitializedRepo(): GitRepoState {
  return {
    initialized: false,
    config: {
      userName: 'Ada Lovelace',
      userEmail: 'ada@gitverse.dev',
      defaultBranch: 'main',
      aliases: {},
      extra: {
        'init.defaultbranch': 'main',
      },
    },
    workingTree: {
      'README.md': '# GitVerse Project\nLearn version control visually.\n',
    },
    index: {},
    objects: {
      blobs: {},
      trees: {},
      commits: {},
      tags: {},
    },
    branches: {},
    remoteBranches: {},
    tags: {},
    HEAD: { type: 'unborn', ref: 'main' },
    reflog: [],
    stashes: [],
    remotes: {},
    mergeState: null,
    rebaseState: null,
    cherryPickState: null,
    bisectState: null,
    notes: {},
    hooks: {
      preCommitSecretCheck: false,
      preCommitNoTodo: false,
      commitMsgConventional: false,
      prePushProtectMain: false,
    },
    prunedObjects: [],
    stepCounter: 0,
  };
}

export function getHeadCommitId(state: GitRepoState): string | null {
  if (!state.initialized) return null;
  if (state.HEAD.type === 'detached') return state.HEAD.commitId;
  if (state.HEAD.type === 'unborn') return null;
  return state.branches[state.HEAD.ref] ?? null;
}

export function getCurrentBranch(state: GitRepoState): string | null {
  if (state.HEAD.type === 'branch' || state.HEAD.type === 'unborn') {
    return state.HEAD.ref;
  }
  return null;
}

export function getHeadSnapshot(state: GitRepoState): Record<string, string> {
  const headId = getHeadCommitId(state);
  if (!headId) return {};
  return state.objects.commits[headId]?.snapshot ?? {};
}

export function createTreeAndBlobs(
  state: GitRepoState,
  snapshot: Record<string, string>
): string {
  const entries: GitTreeEntry[] = [];
  const sortedPaths = Object.keys(snapshot).sort();
  for (const path of sortedPaths) {
    const content = snapshot[path];
    const { id, size } = gitBlobHash(content);
    if (!state.objects.blobs[id]) {
      state.objects.blobs[id] = {
        id,
        type: 'blob',
        content,
        size,
      };
    }
    entries.push({
      mode: '100644',
      type: 'blob',
      id,
      name: path,
    });
  }
  const treeBody = entries.map((e) => `${e.mode} ${e.type} ${e.id}\t${e.name}`).join('\n');
  const treeId = gitObjectHash('tree', treeBody);
  if (!state.objects.trees[treeId]) {
    state.objects.trees[treeId] = {
      id: treeId,
      type: 'tree',
      entries,
    };
  }
  return treeId;
}

export function createCommitObject(
  state: GitRepoState,
  snapshot: Record<string, string>,
  parents: string[],
  message: string
): GitCommit {
  const treeId = createTreeAndBlobs(state, snapshot);
  state.stepCounter += 1;
  const tsEpoch = 1765440000 + state.stepCounter * 60;
  const timestamp = new Date(tsEpoch * 1000).toISOString();
  const author = `${state.config.userName} <${state.config.userEmail}>`;
  const parentLines = parents.map((p) => `parent ${p}`).join('\n');
  const commitBody = [
    `tree ${treeId}`,
    ...(parentLines ? [parentLines] : []),
    `author ${author} ${tsEpoch} +0000`,
    `committer ${author} ${tsEpoch} +0000`,
    '',
    message,
  ].join('\n');

  const id = gitObjectHash('commit', commitBody);
  const commit: GitCommit = {
    id,
    shortId: id.slice(0, 7),
    type: 'commit',
    treeId,
    parents,
    message,
    author,
    committer: author,
    timestamp,
    snapshot: { ...snapshot },
  };
  state.objects.commits[id] = commit;
  return commit;
}

export function pushReflog(
  state: GitRepoState,
  targetId: string,
  action: string,
  message: string
): void {
  state.stepCounter += 1;
  const timestamp = new Date((1765440000 + state.stepCounter * 60) * 1000).toISOString();
  state.reflog.unshift({
    index: 0,
    targetId,
    action,
    message,
    timestamp,
  });
  state.reflog.forEach((entry, idx) => {
    entry.index = idx;
  });
}

export function resolveRevision(state: GitRepoState, rawRev: string): string | null {
  if (!state.initialized || !rawRev) return null;
  let rev = rawRev.trim();

  // Check reflog syntax HEAD@{N}
  const reflogMatch = /^HEAD@\{(\d+)\}$/.exec(rev);
  if (reflogMatch) {
    const idx = Number(reflogMatch[1]);
    return state.reflog[idx]?.targetId ?? null;
  }

  // Handle ~N and ^ suffixes
  let stepsBack = 0;
  let parentIndex = 0;
  while (rev.endsWith('^') || /~\d+$/.test(rev)) {
    if (rev.endsWith('^')) {
      stepsBack += 1;
      parentIndex = 0;
      rev = rev.slice(0, -1);
    } else {
      const m = /~(\d+)$/.exec(rev);
      if (!m) break;
      stepsBack += Number(m[1]);
      rev = rev.slice(0, rev.length - m[0].length);
    }
  }

  let baseId: string | null = null;
  if (rev === 'HEAD' || rev === '@') {
    baseId = getHeadCommitId(state);
  } else if (state.branches[rev]) {
    baseId = state.branches[rev];
  } else if (state.remoteBranches[rev]) {
    baseId = state.remoteBranches[rev];
  } else if (state.tags[rev]) {
    baseId = state.tags[rev].targetId;
  } else if (state.objects.commits[rev]) {
    baseId = rev;
  } else if (rev.length >= 4) {
    const matches = Object.keys(state.objects.commits).filter((id) => id.startsWith(rev));
    if (matches.length === 1) {
      baseId = matches[0];
    }
  }

  if (!baseId) return null;

  let curr: string | null = baseId;
  for (let i = 0; i < stepsBack; i++) {
    if (!curr) return null;
    const commit: GitCommit | undefined = state.objects.commits[curr];
    if (!commit || commit.parents.length === 0) return null;
    curr = commit.parents[parentIndex] ?? commit.parents[0];
  }
  return curr;
}

export function getAncestors(state: GitRepoState, startId: string): Set<string> {
  const visited = new Set<string>();
  const queue = [startId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const commit = state.objects.commits[id];
    if (commit) {
      for (const p of commit.parents) {
        if (!visited.has(p)) queue.push(p);
      }
    }
  }
  return visited;
}

export function findMergeBase(
  state: GitRepoState,
  commitA: string,
  commitB: string
): string | null {
  const ancestorsA = getAncestors(state, commitA);
  const queue = [commitB];
  const visited = new Set<string>();
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    if (ancestorsA.has(id)) return id;
    const commit = state.objects.commits[id];
    if (commit) {
      for (const p of commit.parents) {
        queue.push(p);
      }
    }
  }
  return null;
}

export function getReachableCommitIds(state: GitRepoState): Set<string> {
  const reachable = new Set<string>();
  const seeds: string[] = [];
  const headId = getHeadCommitId(state);
  if (headId) seeds.push(headId);
  Object.values(state.branches).forEach((id) => seeds.push(id));
  Object.values(state.remoteBranches).forEach((id) => seeds.push(id));
  Object.values(state.tags).forEach((t) => seeds.push(t.targetId));

  for (const seed of seeds) {
    for (const anc of getAncestors(state, seed)) {
      reachable.add(anc);
    }
  }
  return reachable;
}

export function matchGitignoreRule(
  state: GitRepoState,
  filePath: string
): { ignored: boolean; line: number; rule: string } | null {
  const raw = state.workingTree['.gitignore'] ?? '';
  if (!raw) return null;
  const lines = raw.split('\n');
  let matched: { ignored: boolean; line: number; rule: string } | null = null;
  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const negated = trimmed.startsWith('!');
    const pattern = negated ? trimmed.slice(1) : trimmed;
    const cleanDir = pattern.replace(/\/$/, '');
    const baseName = filePath.split('/').pop() ?? filePath;

    let isMatch = false;
    if (pattern.endsWith('/')) {
      isMatch = filePath.startsWith(cleanDir + '/') || filePath.includes('/' + cleanDir + '/');
    } else if (pattern.startsWith('*.')) {
      isMatch = filePath.endsWith(pattern.slice(1));
    } else if (pattern.includes('*')) {
      const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
      isMatch = new RegExp(`^${escaped}$`).test(filePath) || new RegExp(`^${escaped}$`).test(baseName);
    } else {
      isMatch =
        filePath === cleanDir ||
        baseName === cleanDir ||
        filePath.startsWith(cleanDir + '/');
    }

    if (isMatch) {
      matched = { ignored: !negated, line: idx + 1, rule: trimmed };
    }
  });
  return matched && (matched as { ignored: boolean }).ignored ? matched : null;
}

export function getFileStatuses(state: GitRepoState): FileStatus[] {
  const headSnap = getHeadSnapshot(state);
  const conflictPaths = new Set<string>();
  state.mergeState?.conflicts.forEach((c) => {
    if (!c.isResolved) conflictPaths.add(c.path);
  });
  state.rebaseState?.conflicts.forEach((c) => {
    if (!c.isResolved) conflictPaths.add(c.path);
  });
  state.cherryPickState?.conflicts.forEach((c) => {
    if (!c.isResolved) conflictPaths.add(c.path);
  });

  const allPaths = new Set<string>([
    ...Object.keys(headSnap),
    ...Object.keys(state.index),
    ...Object.keys(state.workingTree),
  ]);

  const statuses: FileStatus[] = [];
  for (const path of Array.from(allPaths).sort()) {
    if (conflictPaths.has(path)) {
      statuses.push({
        path,
        indexStatus: 'U',
        workingStatus: 'U',
        category: 'conflicted',
      });
      continue;
    }

    const inHead = path in headSnap;
    const inIndex = path in state.index;
    const inWork = path in state.workingTree;

    if (!inHead && !inIndex && inWork) {
      if (matchGitignoreRule(state, path)) {
        continue;
      }
      statuses.push({ path, indexStatus: ' ', workingStatus: '?', category: 'untracked' });
      continue;
    }

    let indexStatus: FileStatus['indexStatus'] = ' ';
    if (!inHead && inIndex) indexStatus = 'A';
    else if (inHead && !inIndex) indexStatus = 'D';
    else if (inHead && inIndex && headSnap[path] !== state.index[path]) indexStatus = 'M';

    let workingStatus: FileStatus['workingStatus'] = ' ';
    if (inIndex && !inWork) workingStatus = 'D';
    else if (inIndex && inWork && state.index[path] !== state.workingTree[path]) workingStatus = 'M';

    let category: FileStatus['category'] = 'clean';
    if (indexStatus !== ' ' && workingStatus === ' ') category = 'staged';
    else if (workingStatus === 'D') category = 'deleted';
    else if (workingStatus === 'M') category = 'modified';
    else if (indexStatus !== ' ') category = 'staged';

    if (category !== 'clean') {
      statuses.push({ path, indexStatus, workingStatus, category });
    }
  }
  return statuses;
}

export function threeWayMergeSnapshots(
  base: Record<string, string>,
  ours: Record<string, string>,
  theirs: Record<string, string>,
  oursLabel: string,
  theirsLabel: string
): { merged: Record<string, string>; conflicts: ConflictFile[] } {
  const allPaths = new Set([
    ...Object.keys(base),
    ...Object.keys(ours),
    ...Object.keys(theirs),
  ]);

  const merged: Record<string, string> = {};
  const conflicts: ConflictFile[] = [];

  for (const path of Array.from(allPaths).sort()) {
    const b = base[path] ?? null;
    const o = ours[path] ?? null;
    const t = theirs[path] ?? null;

    if (o === t) {
      if (o !== null) merged[path] = o;
      continue;
    }
    if (o === b) {
      if (t !== null) merged[path] = t;
      continue;
    }
    if (t === b) {
      if (o !== null) merged[path] = o;
      continue;
    }

    // Both modified differently -> conflict markers
    const conflictText = [
      `<<<<<<< ${oursLabel}`,
      (o ?? '').replace(/\n$/, ''),
      '=======',
      (t ?? '').replace(/\n$/, ''),
      `>>>>>>> ${theirsLabel}`,
      '',
    ].join('\n');

    merged[path] = conflictText;
    conflicts.push({
      path,
      base: b,
      ours: o,
      theirs: t,
      oursLabel,
      theirsLabel,
      isResolved: false,
    });
  }

  return { merged, conflicts };
}

export type SampleRepoPreset = 'empty' | 'basic' | 'branched' | 'conflict' | 'rebase' | 'recovery' | 'bisect';

export function createSampleRepo(preset: SampleRepoPreset = 'branched'): GitRepoState {
  if (preset === 'empty') {
    const s = createUninitializedRepo();
    s.initialized = true;
    s.HEAD = { type: 'unborn', ref: 'main' };
    return s;
  }

  const s = createUninitializedRepo();
  s.initialized = true;
  s.HEAD = { type: 'branch', ref: 'main' };

  const c1 = createCommitObject(
    s,
    {
      'README.md': '# GitVerse App\nVersion 1.0\n',
      'app.ts': 'export const port = 3000;\n',
    },
    [],
    'chore: initial commit'
  );
  s.branches['main'] = c1.id;
  pushReflog(s, c1.id, 'commit (initial)', c1.message);

  const c2 = createCommitObject(
    s,
    {
      'README.md': '# GitVerse App\nVersion 1.0\nDocs ready.\n',
      'app.ts': 'export const port = 3000;\nexport const env = "dev";\n',
    },
    [c1.id],
    'feat: add environment config'
  );
  s.branches['main'] = c2.id;
  pushReflog(s, c2.id, 'commit', c2.message);

  if (preset === 'basic') {
    s.workingTree = { ...c2.snapshot };
    s.index = { ...c2.snapshot };
    s.remotes['origin'] = {
      name: 'origin',
      url: 'https://github.com/gitverse/demo.git',
      branches: { main: c2.id },
      tags: {},
      commits: { [c1.id]: c1, [c2.id]: c2 },
    };
    s.remoteBranches['origin/main'] = c2.id;
    return s;
  }

  if (preset === 'bisect') {
    const c3 = createCommitObject(
      s,
      { ...c2.snapshot, 'calc.ts': 'export const add = (a: number, b: number) => a + b;\n' },
      [c2.id],
      'feat(calc): add calculator helper'
    );
    const c4 = createCommitObject(
      s,
      { ...c3.snapshot, 'calc.ts': 'export const add = (a: number, b: number) => a - b; // BUG\n' },
      [c3.id],
      'refactor(calc): optimize arithmetic'
    );
    const c5 = createCommitObject(
      s,
      { ...c4.snapshot, 'ui.ts': 'export const title = "GitVerse";\n' },
      [c4.id],
      'feat(ui): update header banner'
    );
    const c6 = createCommitObject(
      s,
      { ...c5.snapshot, 'README.md': c2.snapshot['README.md'] + 'Release notes added.\n' },
      [c5.id],
      'docs: update release notes'
    );
    s.branches['main'] = c6.id;
    pushReflog(s, c6.id, 'commit', c6.message);
    s.workingTree = { ...c6.snapshot };
    s.index = { ...c6.snapshot };
    return s;
  }

  if (preset === 'conflict') {
    const f1 = createCommitObject(
      s,
      {
        'README.md': '# GitVerse App\nVersion 1.0\nDocs ready.\n',
        'app.ts': 'export const port = 8080;\nexport const env = "staging";\n',
      },
      [c2.id],
      'feat(config): update port to 8080 for staging'
    );
    s.branches['feature/config'] = f1.id;

    const m3 = createCommitObject(
      s,
      {
        'README.md': '# GitVerse App\nVersion 1.0\nDocs ready.\n',
        'app.ts': 'export const port = 4000;\nexport const env = "production";\n',
      },
      [c2.id],
      'fix(config): set production port 4000'
    );
    s.branches['main'] = m3.id;
    pushReflog(s, m3.id, 'commit', m3.message);
    s.workingTree = { ...m3.snapshot };
    s.index = { ...m3.snapshot };
    return s;
  }

  // Branched, rebase, or recovery presets
  const f1 = createCommitObject(
    s,
    {
      'README.md': '# GitVerse App\nVersion 1.0\nDocs ready.\n',
      'app.ts': 'export const port = 3000;\nexport const env = "dev";\n',
      'auth.ts': 'export function login(user: string) {\n  return Boolean(user);\n}\n',
    },
    [c2.id],
    'feat(auth): scaffold login helper'
  );

  const f2 = createCommitObject(
    s,
    {
      'README.md': '# GitVerse App\nVersion 1.0\nDocs ready.\n',
      'app.ts': 'export const port = 3000;\nexport const env = "dev";\n',
      'auth.ts': 'export function login(user: string) {\n  return user.trim().length > 0;\n}\n',
    },
    [f1.id],
    'feat(auth): validate non-empty username'
  );
  s.branches['feature/auth'] = f2.id;

  const m3 = createCommitObject(
    s,
    {
      'README.md': '# GitVerse App\nVersion 1.1\nDocs ready.\n',
      'app.ts': 'export const port = 3000;\nexport const env = "dev";\n',
      'health.ts': 'export const ok = true;\n',
    },
    [c2.id],
    'feat: add healthcheck endpoint'
  );
  s.branches['main'] = m3.id;
  pushReflog(s, m3.id, 'commit', m3.message);

  if (preset === 'rebase') {
    s.HEAD = { type: 'branch', ref: 'feature/auth' };
    s.workingTree = { ...f2.snapshot };
    s.index = { ...f2.snapshot };
    pushReflog(s, f2.id, 'checkout', 'moving from main to feature/auth');
  } else if (preset === 'recovery') {
    // Include an unreachable orphan commit recorded in reflog for recovery labs
    const lost = createCommitObject(
      s,
      {
        ...m3.snapshot,
        'secret-fix.ts': 'export const hotfix = "recovered";\n',
      },
      [m3.id],
      'wip: critical hotfix before accidental reset'
    );
    pushReflog(s, lost.id, 'commit', lost.message);
    pushReflog(s, m3.id, 'reset', 'moving to HEAD~1');
    s.workingTree = { ...m3.snapshot };
    s.index = { ...m3.snapshot };
  } else {
    s.workingTree = { ...m3.snapshot };
    s.index = { ...m3.snapshot };
  }

  s.remotes['origin'] = {
    name: 'origin',
    url: 'https://github.com/gitverse/demo.git',
    branches: { main: c2.id },
    tags: {},
    commits: { [c1.id]: c1, [c2.id]: c2 },
  };
  s.remoteBranches['origin/main'] = c2.id;
  return s;
}
