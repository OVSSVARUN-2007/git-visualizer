export type StageTransition =
  | 'init'
  | 'working-change'
  | 'working-to-index'
  | 'index-to-repo'
  | 'branch-create'
  | 'branch-delete'
  | 'head-switch'
  | 'merge-ff'
  | 'merge-3way'
  | 'merge-squash'
  | 'conflict'
  | 'rebase'
  | 'reset'
  | 'revert'
  | 'cherry-pick'
  | 'stash'
  | 'remote-sync'
  | 'tag'
  | 'gc';

export interface GitBlob {
  id: string;
  type: 'blob';
  content: string;
  size: number;
}

export interface GitTreeEntry {
  mode: string;
  type: 'blob' | 'tree';
  id: string;
  name: string;
}

export interface GitTree {
  id: string;
  type: 'tree';
  entries: GitTreeEntry[];
}

export interface GitCommit {
  id: string;
  shortId: string;
  type: 'commit';
  treeId: string;
  parents: string[];
  message: string;
  author: string;
  committer: string;
  timestamp: string;
  snapshot: Record<string, string>;
}

export interface GitTag {
  id: string;
  type: 'tag';
  name: string;
  targetId: string;
  annotated: boolean;
  tagger?: string;
  message?: string;
  timestamp?: string;
}

export interface GitReflogEntry {
  index: number;
  targetId: string;
  action: string;
  message: string;
  timestamp: string;
}

export interface GitStashEntry {
  index: number;
  message: string;
  branch: string;
  baseCommitId: string;
  workingTree: Record<string, string>;
  indexFiles: Record<string, string>;
}

export interface ConflictFile {
  path: string;
  base: string | null;
  ours: string | null;
  theirs: string | null;
  oursLabel: string;
  theirsLabel: string;
  isResolved: boolean;
}

export interface MergeState {
  inProgress: boolean;
  targetBranch: string;
  targetCommitId: string;
  strategy: 'merge' | 'squash';
  noFf: boolean;
  conflicts: ConflictFile[];
}

export type RebaseAction = 'pick' | 'reword' | 'edit' | 'squash' | 'fixup' | 'drop';

export interface RebaseTodoItem {
  action: RebaseAction;
  commitId: string;
  message: string;
}

export interface RebaseState {
  active: boolean;
  ontoId: string;
  ontoLabel: string;
  originalBranch: string | null;
  originalHeadId: string;
  currentHeadId: string;
  remaining: RebaseTodoItem[];
  replayedCommits: string[];
  pausedForEdit?: boolean;
  conflicts: ConflictFile[];
}

export interface CherryPickState {
  active: boolean;
  commitId: string;
  conflicts: ConflictFile[];
}

export interface BisectState {
  active: boolean;
  originalHead: GitHead;
  badId: string | null;
  goodIds: string[];
  currentId: string | null;
  candidates: string[];
  culpritId: string | null;
}

export interface RemoteRepoState {
  name: string;
  url: string;
  branches: Record<string, string>;
  tags: Record<string, string>;
  commits: Record<string, GitCommit>;
}

export type GitHead =
  | { type: 'branch'; ref: string }
  | { type: 'detached'; commitId: string }
  | { type: 'unborn'; ref: string };

export interface GitHooksConfig {
  preCommitSecretCheck: boolean;
  preCommitNoTodo: boolean;
  commitMsgConventional: boolean;
  prePushProtectMain: boolean;
}

export interface GitConfig {
  userName: string;
  userEmail: string;
  defaultBranch: string;
  aliases: Record<string, string>;
  extra: Record<string, string>;
}

export interface GitRepoState {
  initialized: boolean;
  config: GitConfig;
  workingTree: Record<string, string>;
  index: Record<string, string>;
  objects: {
    blobs: Record<string, GitBlob>;
    trees: Record<string, GitTree>;
    commits: Record<string, GitCommit>;
    tags: Record<string, GitTag>;
  };
  branches: Record<string, string>;
  remoteBranches: Record<string, string>;
  tags: Record<string, GitTag>;
  HEAD: GitHead;
  reflog: GitReflogEntry[];
  stashes: GitStashEntry[];
  remotes: Record<string, RemoteRepoState>;
  mergeState: MergeState | null;
  rebaseState: RebaseState | null;
  cherryPickState: CherryPickState | null;
  bisectState: BisectState | null;
  notes: Record<string, string>;
  hooks: GitHooksConfig;
  prunedObjects: string[];
  stepCounter: number;
}

export interface FileStatus {
  path: string;
  indexStatus: ' ' | 'A' | 'M' | 'D' | 'U';
  workingStatus: ' ' | '?' | 'M' | 'D' | 'U';
  category: 'staged' | 'modified' | 'untracked' | 'deleted' | 'conflicted' | 'clean';
}

export interface CommandResult {
  ok: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  explanation: string;
  transitions: StageTransition[];
  state: GitRepoState;
}
