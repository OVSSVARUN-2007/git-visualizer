import { parseShellCommand } from './commandParser';
import { gitBlobHash, gitObjectHash } from './hash';
import {
  cloneState,
  createCommitObject,
  createTreeAndBlobs,
  findMergeBase,
  getAncestors,
  getCurrentBranch,
  getFileStatuses,
  getHeadCommitId,
  getHeadSnapshot,
  getReachableCommitIds,
  matchGitignoreRule,
  pushReflog,
  resolveRevision,
  threeWayMergeSnapshots,
} from './repoHelpers';
import type {
  CommandResult,
  GitBlob,
  GitCommit,
  GitRepoState,
  GitTag,
  GitTree,
  RebaseTodoItem,
  StageTransition,
} from './types';

function okResult(
  state: GitRepoState,
  stdout: string,
  explanation: string,
  transitions: StageTransition[] = []
): CommandResult {
  return { ok: true, exitCode: 0, stdout, stderr: '', explanation, transitions, state };
}

function errResult(
  state: GitRepoState,
  stderr: string,
  explanation: string,
  exitCode = 1
): CommandResult {
  return { ok: false, exitCode, stdout: '', stderr, explanation, transitions: [], state };
}

function requireInit(state: GitRepoState): CommandResult | null {
  if (!state.initialized) {
    return errResult(
      state,
      'fatal: not a git repository (or any of the parent directories): .git',
      'No .git directory exists yet. Run `git init` to initialize a repository first.',
      128
    );
  }
  return null;
}

function hasUnresolvedConflicts(state: GitRepoState): boolean {
  const m = state.mergeState?.conflicts.some((c) => !c.isResolved) ?? false;
  const r = state.rebaseState?.conflicts.some((c) => !c.isResolved) ?? false;
  const cp = state.cherryPickState?.conflicts.some((c) => !c.isResolved) ?? false;
  return m || r || cp;
}

function markConflictsResolvedIfClean(state: GitRepoState, path: string): void {
  const content = state.index[path] ?? '';
  const hasMarkers =
    content.includes('<<<<<<<') && content.includes('=======') && content.includes('>>>>>>>');
  if (hasMarkers) return;

  state.mergeState?.conflicts.forEach((c) => {
    if (c.path === path) c.isResolved = true;
  });
  state.rebaseState?.conflicts.forEach((c) => {
    if (c.path === path) c.isResolved = true;
  });
  state.cherryPickState?.conflicts.forEach((c) => {
    if (c.path === path) c.isResolved = true;
  });
}

function computeLineDiff(label: string, oldText: string | undefined, newText: string | undefined): string {
  const oldLines = oldText !== undefined ? oldText.split('\n') : [];
  const newLines = newText !== undefined ? newText.split('\n') : [];
  const out = [`diff --git a/${label} b/${label}`];
  if (oldText === undefined) {
    out.push('new file mode 100644');
    out.push('--- /dev/null');
    out.push(`+++ b/${label}`);
  } else if (newText === undefined) {
    out.push('deleted file mode 100644');
    out.push(`--- a/${label}`);
    out.push('+++ /dev/null');
  } else {
    out.push(`--- a/${label}`);
    out.push(`+++ b/${label}`);
  }
  out.push(`@@ -1,${oldLines.length} +1,${newLines.length} @@`);
  for (const line of oldLines) {
    if (line === '' && oldLines[oldLines.length - 1] === '' && oldLines.length === 1) continue;
    if (!newLines.includes(line)) out.push(`-${line}`);
  }
  for (const line of newLines) {
    if (line === '' && newLines[newLines.length - 1] === '' && newLines.length === 1) continue;
    if (!oldLines.includes(line)) out.push(`+${line}`);
  }
  return out.join('\n');
}

function formatCommitOneline(state: GitRepoState, c: GitCommit): string {
  const refs: string[] = [];
  if (state.HEAD.type === 'detached' && state.HEAD.commitId === c.id) {
    refs.push('HEAD');
  }
  for (const [b, cid] of Object.entries(state.branches)) {
    if (cid === c.id) {
      if (state.HEAD.type === 'branch' && state.HEAD.ref === b) {
        refs.push(`HEAD -> ${b}`);
      } else {
        refs.push(b);
      }
    }
  }
  for (const [rb, cid] of Object.entries(state.remoteBranches)) {
    if (cid === c.id) refs.push(rb);
  }
  for (const t of Object.values(state.tags)) {
    if (t.targetId === c.id) refs.push(`tag: ${t.name}`);
  }
  const refStr = refs.length > 0 ? ` (${refs.join(', ')})` : '';
  return `${c.shortId}${refStr} ${c.message}`;
}

export function executeGitCommand(prevState: GitRepoState, rawInput: string): CommandResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return okResult(prevState, '', '');
  }

  const state = cloneState(prevState);

  let parsed;
  try {
    parsed = parseShellCommand(trimmed);
  } catch (e) {
    return errResult(state, (e as Error).message, 'Fix the syntax error in your command.');
  }

  // Handle shell helpers (echo, ls, cat, touch, rm, pwd, help)
  if (parsed.redirect) {
    const { mode, file, tokensBeforeRedirect } = parsed.redirect;
    if (tokensBeforeRedirect[0] === 'echo') {
      const content = tokensBeforeRedirect.slice(1).join(' ') + '\n';
      if (mode === 'overwrite') {
        state.workingTree[file] = content;
      } else {
        state.workingTree[file] = (state.workingTree[file] ?? '') + content;
      }
      return okResult(
        state,
        '',
        `Updated \`${file}\` in the Working Directory.`,
        ['working-change']
      );
    }
  }

  const cmd = parsed.tokens[0];
  if (cmd === 'pwd') {
    return okResult(state, '/workspace/gitverse-repo', 'Current simulated repository directory.');
  }
  if (cmd === 'ls') {
    const showAll = parsed.tokens.includes('-a') || parsed.tokens.includes('-la');
    const files = Object.keys(state.workingTree).sort();
    if (showAll && state.initialized) files.unshift('.git');
    return okResult(state, files.join('  '), 'Listed files in the Working Directory.');
  }
  if (cmd === 'cat') {
    const target = parsed.tokens[1];
    if (!target) return errResult(state, 'cat: missing file operand', 'Specify a file path.');
    if (!(target in state.workingTree)) {
      return errResult(state, `cat: ${target}: No such file or directory`, 'File not found.');
    }
    return okResult(state, state.workingTree[target].replace(/\n$/, ''), `Read \`${target}\` from Working Directory.`);
  }
  if (cmd === 'touch') {
    const target = parsed.tokens[1];
    if (!target) return errResult(state, 'touch: missing file operand', 'Specify a filename.');
    if (!(target in state.workingTree)) state.workingTree[target] = '';
    return okResult(state, '', `Created/touched \`${target}\` in Working Directory.`, ['working-change']);
  }
  if (cmd === 'rm') {
    const target = parsed.tokens.find((t) => !t.startsWith('-') && t !== 'rm');
    if (!target || !(target in state.workingTree)) {
      return errResult(state, `rm: cannot remove '${target ?? ''}': No such file`, 'File does not exist.');
    }
    delete state.workingTree[target];
    return okResult(state, '', `Removed \`${target}\` from Working Directory (not yet staged).`, ['working-change']);
  }
  if (cmd === 'help') {
    return okResult(
      state,
      [
        'Simulated Shell & Git Commands:',
        '  Shell: ls [-a], cat <file>, touch <file>, echo "text" > <file>, echo "text" >> <file>, rm <file>, pwd, clear',
        '  Git Porcelain: init, config, status, add, rm, mv, commit, log, show, diff, branch, switch, checkout,',
        '                 merge, merge-base, rebase, reset, restore, revert, cherry-pick, stash, tag, reflog,',
        '                 remote, fetch, pull, push, ls-remote, grep, blame, bisect, shortlog, describe, clean',
        '  Git Plumbing:  cat-file, hash-object, ls-tree, ls-files, rev-parse, show-ref, count-objects, fsck, gc',
      ].join('\n'),
      'Displayed supported Simulation Mode commands.'
    );
  }

  if (cmd !== 'git') {
    return errResult(
      state,
      `bash: ${cmd}: command not found in Simulation Mode (try \`help\` or switch to Real Sandbox Mode)`,
      `\`${cmd}\` is not simulated in browser Simulation Mode.`,
      127
    );
  }

  const args = parsed.tokens.slice(1);
  if (args.length === 0 || args[0] === '--help' || args[0] === 'help') {
    const topic = args[1] || (args[0] === 'help' ? args[1] : undefined);
    if (topic) {
      return okResult(
        state,
        `Showing reference for \`git ${topic}\` — open the Command Explorer for full syntax, options, and internal behavior.`,
        `Displayed help reference for \`git ${topic}\`.`
      );
    }
    return okResult(
      state,
      'usage: git [--version] [--help] [-C <path>] <command> [<args>]\n\nCommon commands:\n  init, clone, add, status, diff, commit, restore, branch, switch, merge, rebase, reset, revert, log, stash, tag, reflog, remote, fetch, pull, push',
      'Displayed Git CLI overview.'
    );
  }

  if (args[0] === '--version' || args[0] === 'version') {
    return okResult(state, 'git version 2.47.0 (GITVERSE Simulation Engine)', 'Displayed simulated Git version.');
  }

  let sub = args[0];
  let subArgs = args.slice(1);

  // Expand configured git aliases
  if (state.config.aliases[sub]) {
    const expanded = parseShellCommand(state.config.aliases[sub]).tokens;
    sub = expanded[0];
    subArgs = [...expanded.slice(1), ...subArgs];
  }

  // Handle commands that work before git init
  if (sub === 'init') {
    let defaultBranch = state.config.defaultBranch || 'main';
    const bIdx = subArgs.indexOf('-b');
    if (bIdx !== -1 && subArgs[bIdx + 1]) {
      defaultBranch = subArgs[bIdx + 1];
    } else {
      const eqArg = subArgs.find((a) => a.startsWith('--initial-branch='));
      if (eqArg) defaultBranch = eqArg.split('=')[1];
    }
    const reinit = state.initialized;
    state.initialized = true;
    if (!reinit) {
      state.HEAD = { type: 'unborn', ref: defaultBranch };
    }
    return okResult(
      state,
      reinit
        ? `Reinitialized existing Git repository in /workspace/gitverse-repo/.git/`
        : `Initialized empty Git repository in /workspace/gitverse-repo/.git/ (initial branch: ${defaultBranch})`,
      reinit
        ? 'Reinitialized `.git/` directory safely without overwriting existing commits.'
        : `Created \`.git/\` metadata directory with \`HEAD\` pointing to \`refs/heads/${defaultBranch}\` (unborn until first commit).`,
      ['init']
    );
  }

  if (sub === 'config') {
    const isList = subArgs.includes('--list') || subArgs.includes('-l');
    const showOrigin = subArgs.includes('--show-origin');
    const unsetIdx = subArgs.indexOf('--unset');

    if (unsetIdx !== -1 && subArgs[unsetIdx + 1]) {
      const key = subArgs[unsetIdx + 1].toLowerCase();
      delete state.config.extra[key];
      if (key.startsWith('alias.')) delete state.config.aliases[key.slice(6)];
      return okResult(state, '', `Unset configuration key \`${key}\`.`);
    }

    if (isList) {
      const prefix = showOrigin ? 'file:.git/config\t' : '';
      const lines = [
        `${prefix}user.name=${state.config.userName}`,
        `${prefix}user.email=${state.config.userEmail}`,
        `${prefix}init.defaultbranch=${state.config.defaultBranch}`,
        ...Object.entries(state.config.aliases).map(([k, v]) => `${prefix}alias.${k}=${v}`),
        ...Object.entries(state.config.extra)
          .filter(([k]) => k !== 'init.defaultbranch')
          .map(([k, v]) => `${prefix}${k}=${v}`),
      ];
      return okResult(state, lines.join('\n'), 'Listed active Git configuration values.');
    }

    const positional = subArgs.filter((a) => !a.startsWith('-'));
    if (positional.length === 1) {
      const key = positional[0].toLowerCase();
      if (key === 'user.name') return okResult(state, state.config.userName, 'Read `user.name`.');
      if (key === 'user.email') return okResult(state, state.config.userEmail, 'Read `user.email`.');
      if (key === 'init.defaultbranch') return okResult(state, state.config.defaultBranch, 'Read `init.defaultbranch`.');
      if (key.startsWith('alias.')) {
        const aliasVal = state.config.aliases[key.slice(6)];
        return aliasVal
          ? okResult(state, aliasVal, `Read alias \`${key}\`.`)
          : errResult(state, '', `Key \`${key}\` is not set.`, 1);
      }
      const val = state.config.extra[key];
      return val !== undefined
        ? okResult(state, val, `Read \`${key}\`.`)
        : errResult(state, '', `Key \`${key}\` is not set.`, 1);
    }

    if (positional.length >= 2) {
      const key = positional[0].toLowerCase();
      const value = positional.slice(1).join(' ');
      if (key === 'user.name') state.config.userName = value;
      else if (key === 'user.email') state.config.userEmail = value;
      else if (key === 'init.defaultbranch') state.config.defaultBranch = value;
      else if (key.startsWith('alias.')) state.config.aliases[key.slice(6)] = value;
      else state.config.extra[key] = value;
      return okResult(state, '', `Set \`${key}\` to \`${value}\`.`);
    }

    return errResult(state, 'usage: git config [<options>] <name> [<value>]', 'Provide a config key or `--list`.');
  }

  if (sub === 'clone') {
    const url = subArgs.find((a) => !a.startsWith('-'));
    if (!url) return errResult(state, 'fatal: You must specify a repository to clone.', 'Specify a repository URL.');
    state.initialized = true;
    if (Object.keys(state.objects.commits).length === 0) {
      const c1 = createCommitObject(
        state,
        { 'README.md': `# Cloned from ${url}\n` },
        [],
        'chore: initial commit from remote'
      );
      state.branches['main'] = c1.id;
      state.HEAD = { type: 'branch', ref: 'main' };
      state.workingTree = { ...c1.snapshot };
      state.index = { ...c1.snapshot };
      state.remotes['origin'] = {
        name: 'origin',
        url,
        branches: { main: c1.id },
        tags: {},
        commits: { [c1.id]: c1 },
      };
      state.remoteBranches['origin/main'] = c1.id;
      pushReflog(state, c1.id, 'clone', `from ${url}`);
    }
    return okResult(
      state,
      `Cloning into 'repo'...\nremote: Enumerating objects: done.\nReceiving objects: 100%, done.`,
      `Cloned remote repository \`${url}\`, created local \`main\` tracking \`origin/main\`.`,
      ['init', 'remote-sync']
    );
  }

  const initErr = requireInit(state);
  if (initErr) return initErr;

  switch (sub) {
    case 'status': {
      const short = subArgs.includes('-s') || subArgs.includes('--short');
      const statuses = getFileStatuses(state);
      if (short) {
        const lines = statuses.map((s) => `${s.indexStatus}${s.workingStatus} ${s.path}`);
        return okResult(state, lines.join('\n'), 'Showed compact status (`XY path` format).');
      }

      const branchLine =
        state.HEAD.type === 'detached'
          ? `HEAD detached at ${state.HEAD.commitId.slice(0, 7)}`
          : state.HEAD.type === 'unborn'
            ? `On branch ${state.HEAD.ref}\n\nNo commits yet`
            : `On branch ${state.HEAD.ref}`;

      const staged = statuses.filter((s) => s.indexStatus !== ' ' && s.indexStatus !== 'U');
      const conflicts = statuses.filter((s) => s.category === 'conflicted');
      const unstaged = statuses.filter((s) => s.workingStatus === 'M' || s.workingStatus === 'D');
      const untracked = statuses.filter((s) => s.category === 'untracked');

      const lines = [branchLine];
      if (state.mergeState?.inProgress) lines.push('You have unmerged paths. (fix conflicts and run "git commit")');
      if (state.rebaseState?.active) lines.push(`interactive rebase in progress; onto ${state.rebaseState.ontoId.slice(0, 7)}`);

      if (conflicts.length > 0) {
        lines.push('', 'Unmerged paths:');
        conflicts.forEach((c) => lines.push(`  both modified:   ${c.path}`));
      }
      if (staged.length > 0) {
        lines.push('', 'Changes to be committed:');
        staged.forEach((s) => {
          const verb = s.indexStatus === 'A' ? 'new file:' : s.indexStatus === 'D' ? 'deleted: ' : 'modified:';
          lines.push(`  ${verb}   ${s.path}`);
        });
      }
      if (unstaged.length > 0) {
        lines.push('', 'Changes not staged for commit:');
        unstaged.forEach((s) => {
          const verb = s.workingStatus === 'D' ? 'deleted: ' : 'modified:';
          lines.push(`  ${verb}   ${s.path}`);
        });
      }
      if (untracked.length > 0) {
        lines.push('', 'Untracked files:');
        untracked.forEach((s) => lines.push(`  ${s.path}`));
      }
      if (statuses.length === 0) {
        lines.push('nothing to commit, working tree clean');
      }

      return okResult(state, lines.join('\n'), 'Compared HEAD, Staging Area (Index), and Working Directory.');
    }

    case 'add': {
      const targets = subArgs.filter((a) => !a.startsWith('-'));
      const addAll = subArgs.includes('-A') || subArgs.includes('--all') || targets.includes('.');
      const updateOnly = subArgs.includes('-u') || subArgs.includes('--update');

      if (!addAll && !updateOnly && targets.length === 0) {
        return errResult(state, 'Nothing specified, nothing added.', 'Specify a file path or `.` to stage changes.');
      }

      if (addAll) {
        const allPaths = new Set([...Object.keys(state.workingTree), ...Object.keys(state.index)]);
        for (const p of allPaths) {
          if (p in state.workingTree) {
            // Skip untracked files matched by .gitignore
            if (!(p in state.index) && matchGitignoreRule(state, p)) continue;
            state.index[p] = state.workingTree[p];
            markConflictsResolvedIfClean(state, p);
          } else {
            delete state.index[p];
          }
        }
        return okResult(
          state,
          '',
          'Staged all non-ignored Working Directory modifications, new files, and deletions into the Index.',
          ['working-to-index']
        );
      }

      if (updateOnly) {
        for (const p of Object.keys(state.index)) {
          if (p in state.workingTree) {
            state.index[p] = state.workingTree[p];
            markConflictsResolvedIfClean(state, p);
          } else {
            delete state.index[p];
          }
        }
        return okResult(state, '', 'Updated tracked files in the Index.', ['working-to-index']);
      }

      for (const target of targets) {
        if (target in state.workingTree) {
          state.index[target] = state.workingTree[target];
          markConflictsResolvedIfClean(state, target);
        } else if (target in state.index) {
          delete state.index[target];
        } else {
          return errResult(
            state,
            `fatal: pathspec '${target}' did not match any files`,
            `File \`${target}\` does not exist in the Working Directory or Index.`,
            128
          );
        }
      }
      return okResult(
        state,
        '',
        `Staged ${targets.map((t) => `\`${t}\``).join(', ')} into the Index.`,
        ['working-to-index']
      );
    }

    case 'rm': {
      const cachedOnly = subArgs.includes('--cached');
      const target = subArgs.find((a) => !a.startsWith('-'));
      if (!target) return errResult(state, 'usage: git rm [--cached] <file>', 'Provide a file path.');
      if (!(target in state.index)) {
        return errResult(state, `fatal: pathspec '${target}' did not match any files`, 'File is not tracked in the Index.', 128);
      }
      delete state.index[target];
      if (!cachedOnly) delete state.workingTree[target];
      return okResult(
        state,
        `rm '${target}'`,
        cachedOnly
          ? `Untracked \`${target}\` from the Index while keeping it in Working Directory.`
          : `Removed \`${target}\` from both Index and Working Directory.`,
        ['working-to-index']
      );
    }

    case 'mv': {
      const positional = subArgs.filter((a) => !a.startsWith('-'));
      if (positional.length < 2) {
        return errResult(state, 'usage: git mv <source> <destination>', 'Provide source and destination paths.');
      }
      const [src, dst] = positional;
      if (!(src in state.workingTree)) {
        return errResult(state, `fatal: bad source, source=${src}, destination=${dst}`, `Source \`${src}\` does not exist.`);
      }
      const content = state.workingTree[src];
      delete state.workingTree[src];
      delete state.index[src];
      state.workingTree[dst] = content;
      state.index[dst] = content;
      return okResult(state, '', `Moved \`${src}\` to \`${dst}\` and staged the rename.`, ['working-to-index']);
    }

    case 'commit': {
      if (hasUnresolvedConflicts(state)) {
        return errResult(
          state,
          'error: Committing is not possible because you have unmerged files.\nhint: Fix them up in the work tree, and then use "git add <file>"',
          'Resolve all conflict markers and stage the resolved files with `git add` before committing.',
          128
        );
      }

      const amend = subArgs.includes('--amend');
      const stageTracked = subArgs.includes('-a') || subArgs.includes('--all');
      const allowEmpty = subArgs.includes('--allow-empty');
      const noVerify = subArgs.includes('--no-verify') || subArgs.includes('-n');
      let message = '';
      const mIdx = subArgs.indexOf('-m');
      if (mIdx !== -1 && subArgs[mIdx + 1] !== undefined) {
        message = subArgs[mIdx + 1];
      } else {
        const amIdx = subArgs.indexOf('-am');
        if (amIdx !== -1 && subArgs[amIdx + 1] !== undefined) {
          message = subArgs[amIdx + 1];
        }
      }

      if (stageTracked || subArgs.includes('-am')) {
        for (const p of Object.keys(state.index)) {
          if (p in state.workingTree) state.index[p] = state.workingTree[p];
          else delete state.index[p];
        }
      }

      const headId = getHeadCommitId(state);
      if (amend) {
        if (!headId) {
          return errResult(state, 'fatal: You have nothing to amend.', 'Cannot amend when there are no commits yet.', 128);
        }
        const prevCommit = state.objects.commits[headId];
        const finalMsg = message || prevCommit.message;
        const newCommit = createCommitObject(state, state.index, prevCommit.parents, finalMsg);
        if (state.HEAD.type === 'branch') {
          state.branches[state.HEAD.ref] = newCommit.id;
        } else if (state.HEAD.type === 'detached') {
          state.HEAD = { type: 'detached', commitId: newCommit.id };
        }
        pushReflog(state, newCommit.id, 'commit (amend)', finalMsg);
        return okResult(
          state,
          `[${getCurrentBranch(state) ?? 'detached HEAD'} ${newCommit.shortId}] ${finalMsg}`,
          `Amended the previous commit by creating new commit \`${newCommit.shortId}\` with the updated snapshot/message and moving the branch pointer.`,
          ['index-to-repo']
        );
      }

      if (!message) {
        if (state.mergeState?.inProgress) {
          message = `Merge branch '${state.mergeState.targetBranch}'`;
        } else {
          return errResult(
            state,
            'error: please provide a commit message using -m "<message>"',
            'Provide a commit message with `-m "..."`.'
          );
        }
      }

      const headSnap = getHeadSnapshot(state);
      const isSameAsHead =
        headId !== null &&
        Object.keys(headSnap).length === Object.keys(state.index).length &&
        Object.keys(state.index).every((k) => headSnap[k] === state.index[k]);

      if (!allowEmpty && !state.mergeState?.inProgress && (Object.keys(state.index).length === 0 && !headId || isSameAsHead)) {
        return errResult(
          state,
          'nothing to commit (use "git add <file>..." to stage changes)',
          'The Staging Area matches HEAD. Stage changes with `git add` before committing.'
        );
      }

      if (!noVerify && state.hooks) {
        if (state.hooks.preCommitSecretCheck) {
          for (const [path, content] of Object.entries(state.index)) {
            if (/(API_KEY|SECRET_KEY|AWS_SECRET|PRIVATE_KEY)\s*=/.test(content)) {
              return errResult(
                state,
                `[pre-commit hook] BLOCKED: Potential secret detected in staged file '${path}'.\nhint: Remove the secret or pass --no-verify to bypass (not recommended).`,
                `The \`.git/hooks/pre-commit\` hook aborted the commit because \`${path}\` contains a matching secret pattern.`
              );
            }
          }
        }
        if (state.hooks.preCommitNoTodo) {
          for (const [path, content] of Object.entries(state.index)) {
            if (/\bTODO\b|\bFIXME\b/.test(content)) {
              return errResult(
                state,
                `[pre-commit hook] BLOCKED: Unresolved TODO/FIXME found in staged file '${path}'.`,
                `The \`.git/hooks/pre-commit\` hook blocked committing \`TODO\`/\`FIXME\` markers.`
              );
            }
          }
        }
        if (state.hooks.commitMsgConventional) {
          const okConv = /^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([a-z0-9-]+\))?!?: .{3,}/.test(message);
          if (!okConv) {
            return errResult(
              state,
              `[commit-msg hook] BLOCKED: Commit message "${message}" does not follow Conventional Commits (e.g., "feat: add login").`,
              `The \`.git/hooks/commit-msg\` hook rejected the message because it lacks a valid Conventional Commit prefix.`
            );
          }
        }
      }

      const parents: string[] = [];
      if (headId) parents.push(headId);
      if (state.mergeState?.inProgress && state.mergeState.strategy === 'merge') {
        parents.push(state.mergeState.targetCommitId);
      }

      const commit = createCommitObject(state, state.index, parents, message);
      if (state.HEAD.type === 'unborn') {
        const ref = state.HEAD.ref;
        state.branches[ref] = commit.id;
        state.HEAD = { type: 'branch', ref };
        pushReflog(state, commit.id, 'commit (initial)', message);
      } else if (state.HEAD.type === 'branch') {
        state.branches[state.HEAD.ref] = commit.id;
        pushReflog(state, commit.id, state.mergeState ? 'commit (merge)' : 'commit', message);
      } else {
        state.HEAD = { type: 'detached', commitId: commit.id };
        pushReflog(state, commit.id, 'commit', message);
      }

      state.mergeState = null;

      return okResult(
        state,
        `[${getCurrentBranch(state) ?? 'detached HEAD'} ${commit.shortId}] ${message}\n ${Object.keys(commit.snapshot).length} file(s) in snapshot`,
        `Created commit \`${commit.shortId}\` from the Index snapshot and advanced ${getCurrentBranch(state) ? `branch \`${getCurrentBranch(state)}\`` : 'detached HEAD'}.`,
        ['index-to-repo']
      );
    }

    case 'log': {
      const headId = getHeadCommitId(state);
      if (!headId && !subArgs.includes('--all')) {
        return errResult(state, 'fatal: your current branch does not have any commits yet', 'Create your first commit with `git commit`.', 128);
      }
      const oneline = subArgs.includes('--oneline');
      const all = subArgs.includes('--all');
      const graph = subArgs.includes('--graph');
      const sIdx = subArgs.indexOf('-S');
      const pickaxe = sIdx !== -1 ? subArgs[sIdx + 1] : null;
      const gIdx = subArgs.indexOf('-G');
      const grepRegex = gIdx !== -1 ? new RegExp(subArgs[gIdx + 1]) : null;
      const nFlag = subArgs.find((a) => /^-\d+$/.test(a));
      const limit = nFlag ? Number(nFlag.slice(1)) : 30;

      const seeds = all
        ? Object.values(state.branches)
        : headId
          ? [headId]
          : [];
      const visited = new Set<string>();
      const list: GitCommit[] = [];
      const queue = [...seeds];
      while (queue.length > 0) {
        const id = queue.shift()!;
        if (visited.has(id)) continue;
        visited.add(id);
        const c = state.objects.commits[id];
        if (!c) continue;
        list.push(c);
        c.parents.forEach((p) => queue.push(p));
      }
      list.sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));

      const filtered = list.filter((c) => {
        if (pickaxe) {
          const parentSnap = c.parents[0] ? state.objects.commits[c.parents[0]]?.snapshot ?? {} : {};
          const inCurr = Object.values(c.snapshot).some((v) => v.includes(pickaxe));
          const inPrev = Object.values(parentSnap).some((v) => v.includes(pickaxe));
          return inCurr !== inPrev;
        }
        if (grepRegex) {
          return Object.values(c.snapshot).some((v) => grepRegex.test(v));
        }
        return true;
      }).slice(0, limit);

      const lines = filtered.map((c) => {
        const prefix = graph ? '* ' : '';
        if (oneline) return `${prefix}${formatCommitOneline(state, c)}`;
        return [
          `${prefix}commit ${c.id}`,
          ...(c.parents.length > 1 ? [`Merge: ${c.parents.map((p) => p.slice(0, 7)).join(' ')}`] : []),
          `Author: ${c.author}`,
          `Date:   ${c.timestamp}`,
          '',
          `    ${c.message}`,
          '',
        ].join('\n');
      });
      return okResult(state, lines.join('\n'), 'Traversed commit parent pointers from HEAD/branches.');
    }

    case 'show': {
      const rev = subArgs.find((a) => !a.startsWith('-')) ?? 'HEAD';
      const cid = resolveRevision(state, rev);
      if (!cid) {
        return errResult(state, `fatal: bad object ${rev}`, `Could not resolve revision \`${rev}\`.`, 128);
      }
      const c = state.objects.commits[cid];
      const parentSnap = c.parents[0] ? state.objects.commits[c.parents[0]]?.snapshot ?? {} : {};
      const allPaths = new Set([...Object.keys(parentSnap), ...Object.keys(c.snapshot)]);
      const diffs: string[] = [];
      for (const p of Array.from(allPaths).sort()) {
        if (parentSnap[p] !== c.snapshot[p]) {
          diffs.push(computeLineDiff(p, parentSnap[p], c.snapshot[p]));
        }
      }
      const out = [
        `commit ${c.id}`,
        `Author: ${c.author}`,
        `Date:   ${c.timestamp}`,
        '',
        `    ${c.message}`,
        '',
        ...diffs,
      ].join('\n');
      return okResult(state, out, `Inspected commit \`${c.shortId}\` metadata and snapshot diff.`);
    }

    case 'diff': {
      const cached = subArgs.includes('--cached') || subArgs.includes('--staged');
      const statOnly = subArgs.includes('--stat');
      const positional = subArgs.filter((a) => !a.startsWith('-'));

      let left: Record<string, string>;
      let right: Record<string, string>;
      let explanation = '';

      const rangeArg = positional.find((p) => p.includes('..'));
      if (rangeArg) {
        const triple = rangeArg.includes('...');
        const [rawA, rawB] = rangeArg.split(triple ? '...' : '..');
        const idA = resolveRevision(state, rawA || 'HEAD');
        const idB = resolveRevision(state, rawB || 'HEAD');
        if (!idA || !idB) {
          return errResult(state, `fatal: bad revision '${rangeArg}'`, 'Could not resolve range commits.', 128);
        }
        const baseId = triple ? (findMergeBase(state, idA, idB) ?? idA) : idA;
        left = state.objects.commits[baseId].snapshot;
        right = state.objects.commits[idB].snapshot;
        explanation = triple
          ? `Compared merge-base (${baseId.slice(0, 7)}) against \`${rawB || 'HEAD'}\`.`
          : `Compared commit \`${rawA}\` against \`${rawB}\`.`;
      } else if (positional.length === 2) {
        const idA = resolveRevision(state, positional[0]);
        const idB = resolveRevision(state, positional[1]);
        if (!idA || !idB) {
          return errResult(state, `fatal: ambiguous argument`, 'Could not resolve revisions.', 128);
        }
        left = state.objects.commits[idA].snapshot;
        right = state.objects.commits[idB].snapshot;
        explanation = `Compared \`${positional[0]}\` against \`${positional[1]}\`.`;
      } else {
        left = cached ? getHeadSnapshot(state) : state.index;
        right = cached ? state.index : state.workingTree;
        explanation = cached
          ? 'Compared Staging Area (Index) against HEAD.'
          : 'Compared Working Directory against Staging Area (Index).';
      }

      const allPaths = new Set([...Object.keys(left), ...Object.keys(right)]);
      const chunks: string[] = [];
      for (const p of Array.from(allPaths).sort()) {
        if (left[p] !== right[p]) {
          if (statOnly) {
            const oldLines = left[p]?.split('\n').length ?? 0;
            const newLines = right[p]?.split('\n').length ?? 0;
            chunks.push(` ${p} | ${Math.abs(newLines - oldLines) + 1} ${newLines >= oldLines ? '+' : '-'}`);
          } else {
            chunks.push(computeLineDiff(p, left[p], right[p]));
          }
        }
      }
      return okResult(state, chunks.join('\n'), explanation);
    }

    case 'branch': {
      const showAll = subArgs.includes('-a') || subArgs.includes('--all');
      const showRemotes = subArgs.includes('-r') || subArgs.includes('--remotes');
      const delSoft = subArgs.indexOf('-d');
      const delHard = subArgs.indexOf('-D');
      const renameIdx = subArgs.indexOf('-m');

      if (delSoft !== -1 || delHard !== -1) {
        const force = delHard !== -1;
        const name = subArgs[(force ? delHard : delSoft) + 1];
        if (!name) return errResult(state, 'fatal: branch name required', 'Specify a branch name to delete.', 128);
        if (!(name in state.branches)) {
          return errResult(state, `error: branch '${name}' not found.`, `Branch \`${name}\` does not exist.`);
        }
        if (state.HEAD.type === 'branch' && state.HEAD.ref === name) {
          return errResult(state, `error: Cannot delete branch '${name}' checked out at workspace.`, 'Switch to another branch before deleting it.');
        }
        const branchTip = state.branches[name];
        const headId = getHeadCommitId(state);
        if (!force && headId && !getAncestors(state, headId).has(branchTip)) {
          return errResult(
            state,
            `error: The branch '${name}' is not fully merged.\nIf you are sure you want to delete it, run 'git branch -D ${name}'.`,
            `\`${name}\` has commits not yet merged into HEAD. Use \`-D\` to force delete.`,
            1
          );
        }
        delete state.branches[name];
        return okResult(
          state,
          `Deleted branch ${name} (was ${branchTip.slice(0, 7)}).`,
          `Removed branch pointer \`refs/heads/${name}\`. Its commits remain in the object database until garbage collected.`,
          ['branch-delete']
        );
      }

      if (renameIdx !== -1) {
        const positional = subArgs.slice(renameIdx + 1).filter((a) => !a.startsWith('-'));
        const curr = getCurrentBranch(state);
        const oldName = positional.length >= 2 ? positional[0] : curr;
        const newName = positional.length >= 2 ? positional[1] : positional[0];
        if (!oldName || !newName || !(oldName in state.branches)) {
          return errResult(state, 'fatal: cannot rename branch', 'Specify valid branch name(s).');
        }
        state.branches[newName] = state.branches[oldName];
        delete state.branches[oldName];
        if (state.HEAD.type === 'branch' && state.HEAD.ref === oldName) {
          state.HEAD = { type: 'branch', ref: newName };
        }
        return okResult(state, '', `Renamed branch \`${oldName}\` to \`${newName}\`.`);
      }

      const positional = subArgs.filter((a) => !a.startsWith('-'));
      if (positional.length === 0) {
        const lines: string[] = [];
        if (!showRemotes) {
          if (state.HEAD.type === 'detached') {
            lines.push(`* (HEAD detached at ${state.HEAD.commitId.slice(0, 7)})`);
          }
          for (const b of Object.keys(state.branches).sort()) {
            const active = state.HEAD.type === 'branch' && state.HEAD.ref === b;
            lines.push(`${active ? '* ' : '  '}${b}`);
          }
        }
        if (showAll || showRemotes) {
          for (const rb of Object.keys(state.remoteBranches).sort()) {
            lines.push(`  remotes/${rb}`);
          }
        }
        return okResult(state, lines.join('\n'), 'Listed branch pointers.');
      }

      const newBranch = positional[0];
      const startPoint = positional[1] ? resolveRevision(state, positional[1]) : getHeadCommitId(state);
      if (!startPoint) {
        return errResult(state, 'fatal: Not a valid object name: HEAD', 'Create an initial commit before creating branches.', 128);
      }
      if (newBranch in state.branches) {
        return errResult(state, `fatal: A branch named '${newBranch}' already exists.`, 'Choose a different branch name.', 128);
      }
      state.branches[newBranch] = startPoint;
      return okResult(
        state,
        '',
        `Created branch pointer \`${newBranch}\` pointing to commit \`${startPoint.slice(0, 7)}\`.`,
        ['branch-create']
      );
    }

    case 'switch':
    case 'checkout': {
      const createFlag =
        subArgs.includes('-c') || subArgs.includes('-b') || subArgs.includes('--create');
      const target = subArgs.find((a) => !a.startsWith('-'));
      if (!target) {
        return errResult(state, `usage: git ${sub} [-c|-b] <branch|commit>`, 'Specify a branch or commit.');
      }

      if (createFlag) {
        if (target in state.branches) {
          return errResult(state, `fatal: A branch named '${target}' already exists.`, 'Branch already exists.', 128);
        }
        const headId = getHeadCommitId(state);
        if (!headId) {
          return errResult(state, 'fatal: You are on a branch yet to be born', 'Make an initial commit first.', 128);
        }
        state.branches[target] = headId;
        state.HEAD = { type: 'branch', ref: target };
        pushReflog(state, headId, 'checkout', `moving to ${target}`);
        return okResult(
          state,
          `Switched to a new branch '${target}'`,
          `Created branch \`${target}\` at \`${headId.slice(0, 7)}\` and pointed \`HEAD\` to it.`,
          ['branch-create', 'head-switch']
        );
      }

      // Check if switching to existing branch or commit
      let destId: string | null = null;
      let isBranch = false;
      if (target in state.branches) {
        destId = state.branches[target];
        isBranch = true;
      } else if (sub === 'checkout') {
        destId = resolveRevision(state, target);
      } else if (subArgs.includes('--detach')) {
        destId = resolveRevision(state, target);
      }

      if (!destId) {
        return errResult(
          state,
          `error: pathspec '${target}' did not match any branch or commit`,
          `Could not find branch \`${target}\`. Use \`git ${sub} ${sub === 'switch' ? '-c' : '-b'} ${target}\` to create it.`
        );
      }

      const destSnap = state.objects.commits[destId].snapshot;
      const headSnap = getHeadSnapshot(state);
      // Safety check: protect dirty files that would be overwritten
      const conflictsWithLocal: string[] = [];
      for (const path of Object.keys(state.workingTree)) {
        const modifiedLocally = state.workingTree[path] !== headSnap[path];
        const differsAtTarget = destSnap[path] !== state.workingTree[path];
        if (modifiedLocally && differsAtTarget && path in destSnap) {
          conflictsWithLocal.push(path);
        }
      }
      if (conflictsWithLocal.length > 0) {
        return errResult(
          state,
          `error: Your local changes to the following files would be overwritten by checkout:\n\t${conflictsWithLocal.join('\n\t')}\nPlease commit your changes or stash them before you switch branches.`,
          'Switching would overwrite uncommitted changes. Commit or `git stash` them first.'
        );
      }

      // Preserve untracked files that don't exist in destSnap
      const nextWork: Record<string, string> = { ...destSnap };
      for (const [p, content] of Object.entries(state.workingTree)) {
        if (!(p in headSnap) && !(p in destSnap)) {
          nextWork[p] = content;
        }
      }
      state.workingTree = nextWork;
      state.index = { ...destSnap };

      if (isBranch) {
        state.HEAD = { type: 'branch', ref: target };
        pushReflog(state, destId, 'checkout', `moving to ${target}`);
        return okResult(
          state,
          `Switched to branch '${target}'`,
          `Moved \`HEAD\` to branch \`${target}\` (\`${destId.slice(0, 7)}\`) and updated Index & Working Directory.`,
          ['head-switch']
        );
      } else {
        state.HEAD = { type: 'detached', commitId: destId };
        pushReflog(state, destId, 'checkout', `moving to ${destId.slice(0, 7)}`);
        return okResult(
          state,
          `Note: switching to '${target}'.\n\nYou are in 'detached HEAD' state.`,
          `\`HEAD\` now points directly to commit \`${destId.slice(0, 7)}\` instead of a branch ref.`,
          ['head-switch']
        );
      }
    }

    case 'merge-base': {
      const positional = subArgs.filter((a) => !a.startsWith('-'));
      if (positional.length < 2) return errResult(state, 'usage: git merge-base <commit1> <commit2>', 'Provide two commits/branches.');
      const a = resolveRevision(state, positional[0]);
      const b = resolveRevision(state, positional[1]);
      if (!a || !b) return errResult(state, 'fatal: Not a valid object name', 'Could not resolve one of the revisions.', 128);
      const base = findMergeBase(state, a, b);
      if (!base) return errResult(state, '', 'No common ancestor found.', 1);
      return okResult(state, base, `Found lowest common ancestor \`${base.slice(0, 7)}\`.`);
    }

    case 'merge': {
      if (subArgs.includes('--abort')) {
        if (!state.mergeState?.inProgress) {
          return errResult(state, 'fatal: There is no merge to abort (MERGE_HEAD missing).', 'No merge is currently in progress.', 128);
        }
        const snap = getHeadSnapshot(state);
        state.workingTree = { ...snap };
        state.index = { ...snap };
        state.mergeState = null;
        return okResult(state, '', 'Aborted the merge and restored Working Directory & Index to HEAD.', ['reset']);
      }

      const noFf = subArgs.includes('--no-ff');
      const ffOnly = subArgs.includes('--ff-only');
      const squash = subArgs.includes('--squash');
      const target = subArgs.find((a) => !a.startsWith('-'));
      if (!target) return errResult(state, 'usage: git merge <branch>', 'Specify a branch to merge into HEAD.');

      const headId = getHeadCommitId(state);
      const targetId = resolveRevision(state, target);
      if (!headId || !targetId) {
        return errResult(state, `merge: ${target} - not something we can merge`, `Could not resolve \`${target}\`.`);
      }

      if (headId === targetId || getAncestors(state, headId).has(targetId)) {
        return okResult(state, 'Already up to date.', `\`${target}\` is already an ancestor of HEAD.`);
      }

      // Check fast-forward possibility (HEAD is ancestor of target)
      const targetAncestors = getAncestors(state, targetId);
      const canFastForward = targetAncestors.has(headId);

      if (canFastForward && !noFf && !squash) {
        const targetSnap = state.objects.commits[targetId].snapshot;
        if (state.HEAD.type === 'branch') {
          state.branches[state.HEAD.ref] = targetId;
        } else {
          state.HEAD = { type: 'detached', commitId: targetId };
        }
        state.workingTree = { ...targetSnap };
        state.index = { ...targetSnap };
        pushReflog(state, targetId, 'merge', `Fast-forward to ${target}`);
        return okResult(
          state,
          `Updating ${headId.slice(0, 7)}..${targetId.slice(0, 7)}\nFast-forward`,
          `Fast-forwarded current branch pointer directly to \`${targetId.slice(0, 7)}\` because no divergent commits existed.`,
          ['merge-ff']
        );
      }

      if (ffOnly) {
        return errResult(
          state,
          'fatal: Not possible to fast-forward, aborting.',
          'Branches have diverged; `--ff-only` forbids creating a merge commit.',
          128
        );
      }

      const baseId = findMergeBase(state, headId, targetId);
      const baseSnap = baseId ? state.objects.commits[baseId].snapshot : {};
      const oursSnap = state.objects.commits[headId].snapshot;
      const theirsSnap = state.objects.commits[targetId].snapshot;

      const { merged, conflicts } = threeWayMergeSnapshots(
        baseSnap,
        oursSnap,
        theirsSnap,
        getCurrentBranch(state) ?? headId.slice(0, 7),
        target
      );

      if (conflicts.length > 0) {
        state.workingTree = { ...merged };
        state.index = { ...merged };
        state.mergeState = {
          inProgress: true,
          targetBranch: target,
          targetCommitId: targetId,
          strategy: squash ? 'squash' : 'merge',
          noFf,
          conflicts,
        };
        return errResult(
          state,
          conflicts.map((c) => `CONFLICT (content): Merge conflict in ${c.path}`).join('\n') +
            '\nAutomatic merge failed; fix conflicts and then commit the result.',
          `3-way merge found ${conflicts.length} conflicting file(s) where both branches modified the same file since common ancestor \`${baseId?.slice(0, 7) ?? 'root'}\`.`,
          1
        );
      }

      if (squash) {
        state.workingTree = { ...merged };
        state.index = { ...merged };
        return okResult(
          state,
          `Squash commit -- not updating HEAD\nAutomatic merge went well; stopped before committing as requested`,
          `Squashed changes from \`${target}\` into the Index and Working Directory. Run \`git commit\` to record a single commit.`,
          ['merge-squash']
        );
      }

      const mergeMsg = `Merge branch '${target}' into ${getCurrentBranch(state) ?? 'HEAD'}`;
      const mergeCommit = createCommitObject(state, merged, [headId, targetId], mergeMsg);
      if (state.HEAD.type === 'branch') {
        state.branches[state.HEAD.ref] = mergeCommit.id;
      } else {
        state.HEAD = { type: 'detached', commitId: mergeCommit.id };
      }
      state.workingTree = { ...merged };
      state.index = { ...merged };
      pushReflog(state, mergeCommit.id, 'merge', mergeMsg);

      return okResult(
        state,
        `Merge made by the 'ort' strategy.\n[${getCurrentBranch(state) ?? 'HEAD'} ${mergeCommit.shortId}] ${mergeMsg}`,
        `Created 2-parent merge commit \`${mergeCommit.shortId}\` combining \`${headId.slice(0, 7)}\` and \`${targetId.slice(0, 7)}\` via common ancestor \`${baseId?.slice(0, 7) ?? 'root'}\`.`,
        ['merge-3way']
      );
    }

    case 'rebase': {
      if (subArgs.includes('--abort')) {
        if (!state.rebaseState?.active) {
          return errResult(state, 'fatal: No rebase in progress?', 'There is no active rebase to abort.', 128);
        }
        const origId = state.rebaseState.originalHeadId;
        if (state.rebaseState.originalBranch) {
          state.branches[state.rebaseState.originalBranch] = origId;
          state.HEAD = { type: 'branch', ref: state.rebaseState.originalBranch };
        } else {
          state.HEAD = { type: 'detached', commitId: origId };
        }
        const origSnap = state.objects.commits[origId].snapshot;
        state.workingTree = { ...origSnap };
        state.index = { ...origSnap };
        state.rebaseState = null;
        return okResult(state, '', 'Aborted rebase and restored original branch history.', ['reset']);
      }

      if (subArgs.includes('--continue')) {
        if (!state.rebaseState?.active) {
          return errResult(state, 'fatal: No rebase in progress?', 'No active rebase.', 128);
        }
        if (hasUnresolvedConflicts(state)) {
          return errResult(state, 'error: You must edit all merge conflicts and then mark them as resolved using git add', 'Resolve conflicts and run `git add` first.');
        }
        return continueRebaseLoop(state);
      }

      if (subArgs.includes('--skip')) {
        if (!state.rebaseState?.active) {
          return errResult(state, 'fatal: No rebase in progress?', 'No active rebase.', 128);
        }
        state.rebaseState.conflicts = [];
        state.rebaseState.remaining.shift();
        const currSnap = state.objects.commits[state.rebaseState.currentHeadId].snapshot;
        state.workingTree = { ...currSnap };
        state.index = { ...currSnap };
        return continueRebaseLoop(state);
      }

      const upstream = subArgs.find((a) => !a.startsWith('-'));
      if (!upstream) {
        return errResult(state, 'usage: git rebase <upstream>', 'Specify the upstream branch to replay commits onto.');
      }

      const headId = getHeadCommitId(state);
      const ontoId = resolveRevision(state, upstream);
      if (!headId || !ontoId) {
        return errResult(state, `fatal: invalid upstream '${upstream}'`, `Could not resolve \`${upstream}\`.`, 128);
      }

      const baseId = findMergeBase(state, headId, ontoId);
      const commitsToReplay = collectLinearRange(state, baseId, headId);
      if (commitsToReplay.length === 0) {
        return okResult(state, `Current branch is up to date.`, 'No unique commits to replay onto upstream.');
      }

      const todo: RebaseTodoItem[] = commitsToReplay.map((c) => ({
        action: 'pick',
        commitId: c.id,
        message: c.message,
      }));

      return startRebaseExecution(state, ontoId, upstream, todo);
    }

    case 'reset': {
      const soft = subArgs.includes('--soft');
      const hard = subArgs.includes('--hard');
      const mixed = subArgs.includes('--mixed') || (!soft && !hard);
      const positional = subArgs.filter((a) => !a.startsWith('-'));

      // Check `git reset <file>` (unstage)
      if (positional.length === 1 && positional[0] in state.index && !resolveRevision(state, positional[0])) {
        const file = positional[0];
        const headSnap = getHeadSnapshot(state);
        if (file in headSnap) state.index[file] = headSnap[file];
        else delete state.index[file];
        return okResult(state, `Unstaged changes after reset:\nM\t${file}`, `Reset \`${file}\` in the Staging Area back to HEAD without modifying the Working Directory.`, ['reset']);
      }

      const targetRev = positional[0] ?? 'HEAD';
      const targetId = resolveRevision(state, targetRev);
      if (!targetId) {
        return errResult(state, `fatal: ambiguous argument '${targetRev}': unknown revision`, `Could not resolve \`${targetRev}\`.`, 128);
      }

      const targetSnap = state.objects.commits[targetId].snapshot;
      if (state.HEAD.type === 'branch') {
        state.branches[state.HEAD.ref] = targetId;
      } else {
        state.HEAD = { type: 'detached', commitId: targetId };
      }

      if (mixed || hard) {
        state.index = { ...targetSnap };
      }
      if (hard) {
        state.workingTree = { ...targetSnap };
        state.mergeState = null;
        state.rebaseState = null;
      }
      pushReflog(state, targetId, 'reset', `moving to ${targetRev}`);

      const modeName = soft ? '--soft' : hard ? '--hard' : '--mixed';
      return okResult(
        state,
        `HEAD is now at ${targetId.slice(0, 7)} ${state.objects.commits[targetId].message}`,
        soft
          ? `\`git reset --soft\`: moved branch pointer to \`${targetId.slice(0, 7)}\`, keeping Index and Working Directory untouched.`
          : hard
            ? `\`git reset --hard\`: moved branch pointer to \`${targetId.slice(0, 7)}\` AND reset both Index and Working Directory (uncommitted edits discarded; reachable via reflog).`
            : `\`git reset --mixed\`: moved branch pointer to \`${targetId.slice(0, 7)}\` and reset the Index, preserving Working Directory files.`,
        ['reset']
      );
    }

    case 'restore': {
      const staged = subArgs.includes('--staged');
      const worktree = subArgs.includes('--worktree') || !staged;
      const files = subArgs.filter((a) => !a.startsWith('-'));
      if (files.length === 0) return errResult(state, 'fatal: you must specify path(s) to restore', 'Provide file path(s).', 128);
      const headSnap = getHeadSnapshot(state);

      for (const f of files) {
        if (staged) {
          if (f in headSnap) state.index[f] = headSnap[f];
          else delete state.index[f];
        }
        if (worktree) {
          if (f in state.index) state.workingTree[f] = state.index[f];
          else delete state.workingTree[f];
        }
      }
      return okResult(
        state,
        '',
        staged
          ? `Unstaged ${files.join(', ')} from the Index back to HEAD.`
          : `Restored ${files.join(', ')} in Working Directory from the Index.`,
        ['reset']
      );
    }

    case 'revert': {
      const rev = subArgs.find((a) => !a.startsWith('-'));
      if (!rev) return errResult(state, 'usage: git revert <commit>', 'Specify a commit to revert.');
      const targetId = resolveRevision(state, rev);
      const headId = getHeadCommitId(state);
      if (!targetId || !headId) {
        return errResult(state, `fatal: bad revision '${rev}'`, 'Could not resolve commit.', 128);
      }
      const targetCommit = state.objects.commits[targetId];
      const parentSnap = targetCommit.parents[0]
        ? state.objects.commits[targetCommit.parents[0]].snapshot
        : {};
      const oursSnap = state.objects.commits[headId].snapshot;

      // Inverse 3-way merge: base = target, ours = HEAD, theirs = target's parent
      const { merged, conflicts } = threeWayMergeSnapshots(
        targetCommit.snapshot,
        oursSnap,
        parentSnap,
        'HEAD',
        `parent of ${targetCommit.shortId}`
      );
      if (conflicts.length > 0) {
        state.workingTree = { ...merged };
        state.index = { ...merged };
        return errResult(state, `CONFLICT while reverting ${targetCommit.shortId}`, 'Resolve revert conflict and commit.');
      }

      const revertMsg = `Revert "${targetCommit.message}"`;
      const newCommit = createCommitObject(state, merged, [headId], revertMsg);
      if (state.HEAD.type === 'branch') state.branches[state.HEAD.ref] = newCommit.id;
      else state.HEAD = { type: 'detached', commitId: newCommit.id };
      state.workingTree = { ...merged };
      state.index = { ...merged };
      pushReflog(state, newCommit.id, 'revert', revertMsg);

      return okResult(
        state,
        `[${getCurrentBranch(state) ?? 'HEAD'} ${newCommit.shortId}] ${revertMsg}`,
        `Safely created new commit \`${newCommit.shortId}\` that applies the inverse of \`${targetCommit.shortId}\` without rewriting history.`,
        ['revert']
      );
    }

    case 'cherry-pick': {
      if (subArgs.includes('--abort')) {
        if (!state.cherryPickState?.active) return errResult(state, 'error: no cherry-pick in progress', 'No active cherry-pick.');
        const snap = getHeadSnapshot(state);
        state.workingTree = { ...snap };
        state.index = { ...snap };
        state.cherryPickState = null;
        return okResult(state, '', 'Aborted cherry-pick.', ['reset']);
      }
      const rev = subArgs.find((a) => !a.startsWith('-'));
      if (!rev) return errResult(state, 'usage: git cherry-pick <commit>', 'Specify a commit to cherry-pick.');
      const targetId = resolveRevision(state, rev);
      const headId = getHeadCommitId(state);
      if (!targetId || !headId) return errResult(state, `fatal: bad revision '${rev}'`, 'Could not resolve commit.', 128);

      const targetCommit = state.objects.commits[targetId];
      const baseSnap = targetCommit.parents[0]
        ? state.objects.commits[targetCommit.parents[0]].snapshot
        : {};
      const oursSnap = state.objects.commits[headId].snapshot;
      const { merged, conflicts } = threeWayMergeSnapshots(
        baseSnap,
        oursSnap,
        targetCommit.snapshot,
        'HEAD',
        targetCommit.shortId
      );

      if (conflicts.length > 0) {
        state.workingTree = { ...merged };
        state.index = { ...merged };
        state.cherryPickState = { active: true, commitId: targetId, conflicts };
        return errResult(state, `CONFLICT in cherry-pick of ${targetCommit.shortId}`, 'Resolve conflicts, `git add`, then `git commit`.');
      }

      const newCommit = createCommitObject(state, merged, [headId], targetCommit.message);
      if (state.HEAD.type === 'branch') state.branches[state.HEAD.ref] = newCommit.id;
      else state.HEAD = { type: 'detached', commitId: newCommit.id };
      state.workingTree = { ...merged };
      state.index = { ...merged };
      pushReflog(state, newCommit.id, 'cherry-pick', targetCommit.message);

      return okResult(
        state,
        `[${getCurrentBranch(state) ?? 'HEAD'} ${newCommit.shortId}] ${targetCommit.message}`,
        `Copied changes from \`${targetCommit.shortId}\` onto HEAD as new commit \`${newCommit.shortId}\`.`,
        ['cherry-pick']
      );
    }

    case 'stash': {
      const action = subArgs[0] && !subArgs[0].startsWith('-') ? subArgs[0] : 'push';
      if (action === 'list') {
        const lines = state.stashes.map(
          (st, idx) => `stash@{${idx}}: WIP on ${st.branch}: ${st.baseCommitId.slice(0, 7)} ${st.message}`
        );
        return okResult(state, lines.join('\n'), 'Listed saved stashes.');
      }
      if (action === 'clear') {
        state.stashes = [];
        return okResult(state, '', 'Cleared all stash entries.');
      }
      if (action === 'drop') {
        if (state.stashes.length === 0) return errResult(state, 'error: No stash entries found.', 'Stash stack is empty.');
        state.stashes.shift();
        return okResult(state, 'Dropped refs/stash@{0}', 'Removed top stash entry.');
      }
      if (action === 'show') {
        const st = state.stashes[0];
        if (!st) return errResult(state, 'error: No stash entries found.', 'Stash stack is empty.');
        const files = Object.keys(st.workingTree).join('\n ');
        return okResult(state, ` ${files}`, 'Showed files in `stash@{0}`.');
      }
      if (action === 'apply' || action === 'pop') {
        const st = state.stashes[0];
        if (!st) return errResult(state, 'error: No stash entries found.', 'Stash stack is empty.');
        state.workingTree = { ...state.workingTree, ...st.workingTree };
        state.index = { ...state.index, ...st.indexFiles };
        if (action === 'pop') state.stashes.shift();
        return okResult(
          state,
          `Applied stash@{0}${action === 'pop' ? ' and dropped it' : ''}.`,
          action === 'pop'
            ? 'Restored stashed changes into Working Directory & Index and popped `stash@{0}`.'
            : 'Restored stashed changes while keeping `stash@{0}` on the stash stack.',
          ['stash']
        );
      }

      // push / default stash
      const headId = getHeadCommitId(state);
      if (!headId) return errResult(state, 'error: You do not have the initial commit yet', 'Make an initial commit first.');
      const includeUntracked = subArgs.includes('-u') || subArgs.includes('--include-untracked');
      const mIdx = subArgs.indexOf('-m');
      const msg = mIdx !== -1 && subArgs[mIdx + 1] ? subArgs[mIdx + 1] : state.objects.commits[headId].message;
      const headSnap = getHeadSnapshot(state);

      const hasDirty =
        JSON.stringify(state.workingTree) !== JSON.stringify(headSnap) ||
        JSON.stringify(state.index) !== JSON.stringify(headSnap);
      if (!hasDirty) {
        return okResult(state, 'No local changes to save', 'Working directory is already clean.');
      }

      state.stashes.unshift({
        index: 0,
        message: msg,
        branch: getCurrentBranch(state) ?? 'HEAD',
        baseCommitId: headId,
        workingTree: { ...state.workingTree },
        indexFiles: { ...state.index },
      });
      // Preserve untracked files unless -u specified
      const nextWork = { ...headSnap };
      if (!includeUntracked) {
        for (const [p, c] of Object.entries(state.workingTree)) {
          if (!(p in headSnap) && !(p in state.index)) nextWork[p] = c;
        }
      }
      state.workingTree = nextWork;
      state.index = { ...headSnap };

      return okResult(
        state,
        `Saved working directory and index state WIP on ${getCurrentBranch(state) ?? 'HEAD'}: ${headId.slice(0, 7)} ${msg}`,
        'Saved uncommitted changes onto the stash stack and restored a clean working tree.',
        ['stash']
      );
    }

    case 'tag': {
      const delIdx = subArgs.indexOf('-d');
      if (delIdx !== -1 && subArgs[delIdx + 1]) {
        const name = subArgs[delIdx + 1];
        if (!(name in state.tags)) return errResult(state, `error: tag '${name}' not found.`, 'Tag does not exist.');
        delete state.tags[name];
        return okResult(state, `Deleted tag '${name}'`, `Deleted tag \`${name}\`.`, ['tag']);
      }
      const annotated = subArgs.includes('-a');
      const mIdx = subArgs.indexOf('-m');
      const msg = mIdx !== -1 ? subArgs[mIdx + 1] : '';
      const positional = subArgs.filter((a, i) => !a.startsWith('-') && i !== mIdx + 1);

      if (positional.length === 0 || subArgs.includes('-l')) {
        return okResult(state, Object.keys(state.tags).sort().join('\n'), 'Listed repository tags.');
      }
      const tagName = positional[0];
      const targetId = positional[1] ? resolveRevision(state, positional[1]) : getHeadCommitId(state);
      if (!targetId) return errResult(state, 'fatal: Failed to resolve HEAD as a valid ref.', 'No commit to tag.', 128);

      const tagObj: GitTag = {
        id: gitObjectHash('tag', `${targetId}:${tagName}:${msg}`),
        type: 'tag',
        name: tagName,
        targetId,
        annotated,
        tagger: annotated ? `${state.config.userName} <${state.config.userEmail}>` : undefined,
        message: annotated ? msg || tagName : undefined,
      };
      state.tags[tagName] = tagObj;
      if (annotated) state.objects.tags[tagObj.id] = tagObj;
      return okResult(
        state,
        '',
        annotated
          ? `Created annotated tag object \`${tagName}\` (${tagObj.id.slice(0, 7)}) pointing to \`${targetId.slice(0, 7)}\`.`
          : `Created lightweight tag \`${tagName}\` pointing to \`${targetId.slice(0, 7)}\`.`,
        ['tag']
      );
    }

    case 'reflog': {
      const lines = state.reflog.map(
        (r) => `${r.targetId.slice(0, 7)} HEAD@{${r.index}}: ${r.action}: ${r.message}`
      );
      return okResult(state, lines.join('\n'), 'Showed local HEAD movement history (reflog) including reset/amended commits.');
    }

    case 'remote': {
      const action = subArgs[0];
      if (!action || action === '-v') {
        const lines = Object.values(state.remotes).flatMap((r) =>
          action === '-v'
            ? [`${r.name}\t${r.url} (fetch)`, `${r.name}\t${r.url} (push)`]
            : [r.name]
        );
        return okResult(state, lines.join('\n'), 'Listed configured remote repositories.');
      }
      if (action === 'add' && subArgs[1] && subArgs[2]) {
        const [name, url] = [subArgs[1], subArgs[2]];
        if (state.remotes[name]) return errResult(state, `error: remote ${name} already exists.`, 'Remote already exists.');
        state.remotes[name] = { name, url, branches: {}, tags: {}, commits: {} };
        return okResult(state, '', `Registered remote \`${name}\` -> \`${url}\`.`, ['remote-sync']);
      }
      if (action === 'remove' && subArgs[1]) {
        delete state.remotes[subArgs[1]];
        return okResult(state, '', `Removed remote \`${subArgs[1]}\`.`, ['remote-sync']);
      }
      if (action === 'rename' && subArgs[1] && subArgs[2]) {
        const r = state.remotes[subArgs[1]];
        if (!r) return errResult(state, `error: No such remote: '${subArgs[1]}'`, 'Remote not found.');
        delete state.remotes[subArgs[1]];
        r.name = subArgs[2];
        state.remotes[subArgs[2]] = r;
        return okResult(state, '', `Renamed remote \`${subArgs[1]}\` to \`${subArgs[2]}\`.`, ['remote-sync']);
      }
      return errResult(state, 'usage: git remote [-v | add <name> <url> | remove <name> | rename <old> <new>]', 'Invalid remote subcommand.');
    }

    case 'fetch': {
      const remoteName = subArgs.find((a) => !a.startsWith('-')) ?? 'origin';
      const remote = state.remotes[remoteName];
      if (!remote) return errResult(state, `fatal: '${remoteName}' does not appear to be a git repository`, 'Remote not configured.', 128);
      for (const [id, c] of Object.entries(remote.commits)) {
        if (!state.objects.commits[id]) state.objects.commits[id] = cloneState({ ...state, objects: { ...state.objects } }).objects.commits[id] ?? c;
      }
      for (const [b, cid] of Object.entries(remote.branches)) {
        state.remoteBranches[`${remoteName}/${b}`] = cid;
      }
      return okResult(
        state,
        `From ${remote.url}\n` + Object.entries(remote.branches).map(([b, id]) => ` * [branch] ${b} -> ${remoteName}/${b} (${id.slice(0, 7)})`).join('\n'),
        `Fetched objects and updated remote-tracking pointers \`${remoteName}/*\` without modifying local branches.`,
        ['remote-sync']
      );
    }

    case 'push': {
      const positional = subArgs.filter((a) => !a.startsWith('-'));
      const remoteName = positional[0] ?? 'origin';
      const branchName = positional[1] ?? getCurrentBranch(state);
      const force = subArgs.includes('--force') || subArgs.includes('-f');
      const forceWithLease = subArgs.includes('--force-with-lease');
      const noVerify = subArgs.includes('--no-verify');

      if (!noVerify && state.hooks?.prePushProtectMain && branchName === 'main') {
        return errResult(
          state,
          `[pre-push hook] BLOCKED: Direct pushes to 'main' are disabled by .git/hooks/pre-push.\nhint: Push a feature branch and open a Pull Request (or pass --no-verify).`,
          `The \`.git/hooks/pre-push\` hook prevented pushing directly to \`main\`.`
        );
      }

      const remote = state.remotes[remoteName];
      if (!remote) return errResult(state, `fatal: '${remoteName}' does not appear to be a git repository`, 'Remote not configured.', 128);
      if (!branchName || !(branchName in state.branches)) {
        return errResult(state, 'error: failed to push some refs', 'Ensure you are on a valid branch with commits.');
      }

      const localTip = state.branches[branchName];
      const remoteTip = remote.branches[branchName];
      if (remoteTip && !getAncestors(state, localTip).has(remoteTip)) {
        if (!force && !forceWithLease) {
          return errResult(
            state,
            `! [rejected] ${branchName} -> ${branchName} (non-fast-forward)\nhint: Updates were rejected because the tip of your current branch is behind its remote counterpart.`,
            'Remote has commits your branch lacks. Pull/rebase first, or use `--force-with-lease` if intentional.'
          );
        }
        if (forceWithLease && state.remoteBranches[`${remoteName}/${branchName}`] !== remoteTip) {
          return errResult(
            state,
            `! [rejected] ${branchName} -> ${branchName} (stale info)`,
            '`--force-with-lease` aborted safely because the remote changed since your last `git fetch`.'
          );
        }
      }

      for (const id of getAncestors(state, localTip)) {
        remote.commits[id] = state.objects.commits[id];
      }
      remote.branches[branchName] = localTip;
      state.remoteBranches[`${remoteName}/${branchName}`] = localTip;

      if (subArgs.includes('--tags')) {
        for (const [tName, t] of Object.entries(state.tags)) remote.tags[tName] = t.targetId;
      }

      return okResult(
        state,
        `To ${remote.url}\n   ${(remoteTip ?? '0000000').slice(0, 7)}..${localTip.slice(0, 7)}  ${branchName} -> ${branchName}`,
        `Pushed \`${branchName}\` to \`${remoteName}\` and updated remote-tracking branch \`${remoteName}/${branchName}\`.`,
        ['remote-sync']
      );
    }

    case 'pull': {
      const useRebase = subArgs.includes('--rebase');
      const positional = subArgs.filter((a) => !a.startsWith('-'));
      const remoteName = positional[0] ?? 'origin';
      const branchName = positional[1] ?? getCurrentBranch(state) ?? 'main';

      const fetchRes = executeGitCommand(state, `git fetch ${remoteName}`);
      if (!fetchRes.ok) return fetchRes;
      const trackingRef = `${remoteName}/${branchName}`;
      if (!(trackingRef in fetchRes.state.remoteBranches)) {
        return errResult(fetchRes.state, `fatal: couldn't find remote ref ${branchName}`, 'Remote branch not found.');
      }
      const nextCmd = useRebase ? `git rebase ${trackingRef}` : `git merge ${trackingRef}`;
      const res = executeGitCommand(fetchRes.state, nextCmd);
      return {
        ...res,
        explanation: `Fetched \`${remoteName}\` and ran \`${nextCmd}\`. ${res.explanation}`,
      };
    }

    case 'ls-remote': {
      const remoteName = subArgs[0] ?? 'origin';
      const remote = state.remotes[remoteName];
      if (!remote) return errResult(state, `fatal: '${remoteName}' does not appear to be a git repository`, 'Remote not found.', 128);
      const lines = Object.entries(remote.branches).map(([b, id]) => `${id}\trefs/heads/${b}`);
      return okResult(state, lines.join('\n'), `Listed refs advertised by \`${remoteName}\`.`);
    }

    case 'grep': {
      const pattern = subArgs.find((a) => !a.startsWith('-'));
      if (!pattern) return errResult(state, 'usage: git grep <pattern>', 'Provide a search pattern.');
      const matches: string[] = [];
      for (const [path, content] of Object.entries(state.workingTree).sort()) {
        content.split('\n').forEach((line, idx) => {
          if (line.includes(pattern)) matches.push(`${path}:${idx + 1}:${line}`);
        });
      }
      return okResult(state, matches.join('\n'), `Searched tracked files for \`${pattern}\`.`);
    }

    case 'blame': {
      const file = subArgs.find((a) => !a.startsWith('-'));
      if (!file || !(file in state.workingTree)) {
        return errResult(state, `fatal: no such path '${file ?? ''}' in HEAD`, 'Specify an existing tracked file.', 128);
      }
      const headId = getHeadCommitId(state);
      const commit = headId ? state.objects.commits[headId] : null;
      const lines = state.workingTree[file].split('\n').filter((_, i, arr) => i < arr.length - 1 || arr[i] !== '');
      const out = lines.map(
        (line, idx) =>
          `${commit ? commit.shortId : '0000000'} (${state.config.userName} ${idx + 1}) ${line}`
      );
      return okResult(state, out.join('\n'), `Annotated each line of \`${file}\` with commit attribution.`);
    }

    case 'shortlog': {
      const counts: Record<string, string[]> = {};
      Object.values(state.objects.commits).forEach((c) => {
        if (!counts[c.author]) counts[c.author] = [];
        counts[c.author].push(c.message);
      });
      const out = Object.entries(counts)
        .map(([author, msgs]) => `${author} (${msgs.length}):\n` + msgs.map((m) => `      ${m}`).join('\n'))
        .join('\n\n');
      return okResult(state, out, 'Summarized commit log grouped by author.');
    }

    case 'describe': {
      const headId = getHeadCommitId(state);
      if (!headId) return errResult(state, 'fatal: No names found', 'No commits exist.');
      const tag = Object.values(state.tags).find((t) => t.targetId === headId);
      if (tag) return okResult(state, tag.name, `HEAD is directly tagged as \`${tag.name}\`.`);
      return okResult(state, headId.slice(0, 7), 'No reachable tag found; returned short commit hash.');
    }

    case 'clean': {
      const dryRun = subArgs.includes('-n') || subArgs.includes('--dry-run');
      const force = subArgs.includes('-f') || subArgs.includes('-fd');
      if (!dryRun && !force) {
        return errResult(state, 'fatal: clean.requireForce defaults to true and neither -i, -n, nor -f given; refusing to clean', 'Pass `-n` to preview or `-f` to remove untracked files.', 128);
      }
      const untracked = getFileStatuses(state).filter((s) => s.category === 'untracked').map((s) => s.path);
      if (!dryRun) {
        untracked.forEach((p) => delete state.workingTree[p]);
      }
      return okResult(
        state,
        untracked.map((p) => `${dryRun ? 'Would remove' : 'Removing'} ${p}`).join('\n'),
        dryRun ? 'Previewed untracked files that would be deleted.' : 'Removed untracked files from Working Directory.',
        dryRun ? [] : ['working-change']
      );
    }

    case 'bisect': {
      const action = subArgs[0];
      if (action === 'start') {
        state.bisectState = {
          active: true,
          originalHead: state.HEAD,
          badId: null,
          goodIds: [],
          currentId: getHeadCommitId(state),
          candidates: [],
          culpritId: null,
        };
        return okResult(state, 'status: waiting for both good and bad commits', 'Started binary search session (`git bisect`).');
      }
      if (action === 'reset') {
        if (state.bisectState) {
          state.HEAD = state.bisectState.originalHead;
          const snap = getHeadSnapshot(state);
          state.workingTree = { ...snap };
          state.index = { ...snap };
          state.bisectState = null;
        }
        return okResult(state, 'We are not bisecting.', 'Ended `git bisect` and restored original HEAD.', ['head-switch']);
      }
      if (!state.bisectState?.active) {
        return errResult(state, 'You need to start by "git bisect start"', 'Run `git bisect start` first.');
      }
      if (action === 'bad') {
        state.bisectState.badId = subArgs[1] ? resolveRevision(state, subArgs[1]) : getHeadCommitId(state);
      } else if (action === 'good') {
        const gid = subArgs[1] ? resolveRevision(state, subArgs[1]) : getHeadCommitId(state);
        if (gid && !state.bisectState.goodIds.includes(gid)) {
          state.bisectState.goodIds.push(gid);
        }
      }
      if (state.bisectState.badId && state.bisectState.goodIds.length > 0) {
        const goodSet = new Set(state.bisectState.goodIds);
        const range: GitCommit[] = [];
        let cursor: string | undefined = state.bisectState.badId;
        while (cursor && !goodSet.has(cursor)) {
          const c: GitCommit | undefined = state.objects.commits[cursor];
          if (!c) break;
          range.unshift(c);
          cursor = c.parents[0];
        }
        state.bisectState.candidates = range.map((c) => c.id);
        if (range.length <= 1) {
          const culprit = state.objects.commits[state.bisectState.badId];
          state.bisectState.culpritId = culprit?.id ?? null;
          state.bisectState.currentId = culprit?.id ?? null;
          return okResult(
            state,
            `${culprit?.id} is the first bad commit\ncommit ${culprit?.id}\n    ${culprit?.message}`,
            `Binary search narrowed down the regression to \`${culprit?.shortId}\`.`
          );
        }
        const mid = range[Math.floor((range.length - 1) / 2)];
        state.bisectState.currentId = mid.id;
        state.HEAD = { type: 'detached', commitId: mid.id };
        state.workingTree = { ...mid.snapshot };
        state.index = { ...mid.snapshot };
        return okResult(
          state,
          `Bisecting: ${range.length - 1} revisions left to test after this\n[${mid.shortId}] ${mid.message}`,
          `Checked out midpoint commit \`${mid.shortId}\` for testing.`,
          ['head-switch']
        );
      }
      return okResult(state, 'status: waiting for remaining good/bad boundary', 'Recorded bisect boundary.');
    }

    // ---- PLUMBING COMMANDS ----
    case 'hash-object': {
      const write = subArgs.includes('-w');
      const file = subArgs.find((a) => !a.startsWith('-'));
      if (!file || !(file in state.workingTree)) {
        return errResult(state, `fatal: Cannot open '${file ?? ''}': No such file`, 'Provide an existing file in Working Directory.', 128);
      }
      const content = state.workingTree[file];
      const { id, size } = gitBlobHash(content);
      if (write) {
        state.objects.blobs[id] = { id, type: 'blob', content, size };
      }
      return okResult(
        state,
        id,
        write
          ? `Hashed \`blob ${size}\\0...\` and stored compressed object \`${id.slice(0, 7)}\` in \`.git/objects\`.`
          : `Computed Git SHA-1 blob hash \`${id}\` without writing to object database.`
      );
    }

    case 'cat-file': {
      const mode = subArgs.find((a) => a === '-t' || a === '-p' || a === '-s');
      const target = subArgs.find((a) => !a.startsWith('-'));
      if (!mode || !target) return errResult(state, 'usage: git cat-file (-t | -p | -s) <object>', 'Specify `-t`, `-p`, or `-s` and an object ID.');

      const resolvedCommitId = resolveRevision(state, target);
      const blob = state.objects.blobs[target] ?? Object.values(state.objects.blobs).find((b) => b.id.startsWith(target));
      const tree = state.objects.trees[target] ?? Object.values(state.objects.trees).find((t) => t.id.startsWith(target));
      const commit = resolvedCommitId ? state.objects.commits[resolvedCommitId] : undefined;
      const tag = state.objects.tags[target] ?? Object.values(state.objects.tags).find((t) => t.id.startsWith(target));

      const candidates: Array<GitBlob | GitTree | GitCommit | GitTag | undefined> = [blob, tree, commit, tag];
      const obj = candidates.find((x): x is GitBlob | GitTree | GitCommit | GitTag => Boolean(x));
      if (!obj) return errResult(state, `fatal: Not a valid object name ${target}`, 'Object not found in `.git/objects`.', 128);

      if (mode === '-t') return okResult(state, obj.type, `Inspected object type: \`${obj.type}\`.`);
      if (mode === '-s') {
        const size = obj.type === 'blob' ? obj.size : JSON.stringify(obj).length;
        return okResult(state, String(size), `Inspected object byte size.`);
      }
      if (obj.type === 'blob') return okResult(state, obj.content.replace(/\n$/, ''), 'Pretty-printed blob file contents.');
      if (obj.type === 'tree') {
        const lines = obj.entries.map((e) => `${e.mode} ${e.type} ${e.id}\t${e.name}`);
        return okResult(state, lines.join('\n'), 'Pretty-printed tree directory entries.');
      }
      if (obj.type === 'commit') {
        const lines = [
          `tree ${obj.treeId}`,
          ...obj.parents.map((p) => `parent ${p}`),
          `author ${obj.author}`,
          `committer ${obj.committer}`,
          '',
          obj.message,
        ];
        return okResult(state, lines.join('\n'), 'Pretty-printed raw commit object.');
      }
      if (obj.type === 'tag') {
        return okResult(state, `object ${obj.targetId}\ntype commit\ntag ${obj.name}\n\n${obj.message ?? ''}`, 'Pretty-printed annotated tag object.');
      }
      return errResult(state, `fatal: unsupported object`, 'Unsupported object type.');
    }

    case 'ls-tree': {
      const target = subArgs.find((a) => !a.startsWith('-')) ?? 'HEAD';
      let tree = state.objects.trees[target] ?? Object.values(state.objects.trees).find((t) => t.id.startsWith(target));
      if (!tree) {
        const cid = resolveRevision(state, target);
        if (cid) tree = state.objects.trees[state.objects.commits[cid].treeId];
      }
      if (!tree) return errResult(state, `fatal: Not a valid object name ${target}`, 'Could not resolve tree.', 128);
      return okResult(
        state,
        tree.entries.map((e) => `${e.mode} ${e.type} ${e.id}\t${e.name}`).join('\n'),
        `Listed entries of tree object \`${tree.id.slice(0, 7)}\`.`
      );
    }

    case 'ls-files': {
      const stage = subArgs.includes('--stage') || subArgs.includes('-s');
      const paths = Object.keys(state.index).sort();
      const lines = paths.map((p) => {
        if (!stage) return p;
        const { id } = gitBlobHash(state.index[p]);
        return `100644 ${id} 0\t${p}`;
      });
      return okResult(state, lines.join('\n'), 'Listed entries currently stored in `.git/index` (Staging Area).');
    }

    case 'rev-parse': {
      const rev = subArgs.find((a) => !a.startsWith('-'));
      if (!rev) return errResult(state, 'usage: git rev-parse <rev>', 'Provide a revision.');
      const cid = resolveRevision(state, rev);
      if (!cid) return errResult(state, `fatal: ambiguous argument '${rev}': unknown revision`, 'Revision not found.', 128);
      return okResult(state, cid, `Resolved \`${rev}\` to full 40-character SHA-1 \`${cid}\`.`);
    }

    case 'show-ref': {
      const lines = [
        ...Object.entries(state.branches).map(([b, id]) => `${id} refs/heads/${b}`),
        ...Object.entries(state.remoteBranches).map(([rb, id]) => `${id} refs/remotes/${rb}`),
        ...Object.values(state.tags).map((t) => `${t.id} refs/tags/${t.name}`),
      ];
      return okResult(state, lines.join('\n'), 'Listed all references stored under `.git/refs`.');
    }

    case 'count-objects': {
      const count =
        Object.keys(state.objects.blobs).length +
        Object.keys(state.objects.trees).length +
        Object.keys(state.objects.commits).length +
        Object.keys(state.objects.tags).length;
      return okResult(state, `${count} objects, ${Math.max(1, count * 2)} kilobytes`, 'Counted loose objects in `.git/objects`.');
    }

    case 'fsck': {
      const reachable = getReachableCommitIds(state);
      const dangling = Object.keys(state.objects.commits).filter((id) => !reachable.has(id));
      const lines = dangling.map((id) => `dangling commit ${id}`);
      return okResult(
        state,
        lines.join('\n') || 'Checking object directory: 100% done. No dangling objects.',
        dangling.length > 0
          ? `Found ${dangling.length} unreachable (dangling) commit(s) that are still recoverable via \`git reflog\`.`
          : 'Verified object database connectivity and integrity.'
      );
    }

    case 'gc': {
      const pruneNow = subArgs.includes('--prune=now');
      if (pruneNow) {
        const reachable = getReachableCommitIds(state);
        const pruned: string[] = [];
        for (const id of Object.keys(state.objects.commits)) {
          if (!reachable.has(id)) {
            delete state.objects.commits[id];
            pruned.push(id);
          }
        }
        state.prunedObjects.push(...pruned);
        return okResult(
          state,
          `Enumerating objects: done.\nPruned ${pruned.length} unreachable object(s).`,
          `Ran garbage collection and pruned ${pruned.length} unreachable commit(s).`,
          ['gc']
        );
      }
      return okResult(
        state,
        'Enumerating objects: done.\nCounting objects: 100%, done.\nWriting objects: 100%, done.',
        'Compressed loose objects into packfile representation (unreachable objects kept until expiry).'
      );
    }

    case 'prune': {
      const dryRun = subArgs.includes('-n') || subArgs.includes('--dry-run');
      const reachable = getReachableCommitIds(state);
      const unreachable = Object.keys(state.objects.commits).filter((id) => !reachable.has(id));
      if (!dryRun) {
        unreachable.forEach((id) => {
          delete state.objects.commits[id];
        });
        state.prunedObjects.push(...unreachable);
      }
      return okResult(
        state,
        unreachable.map((id) => `${id} commit`).join('\n'),
        dryRun
          ? `Previewed ${unreachable.length} unreachable commit(s) eligible for pruning.`
          : `Pruned ${unreachable.length} unreachable commit object(s).`,
        dryRun ? [] : ['gc']
      );
    }

    case 'verify-pack': {
      const commits = Object.values(state.objects.commits);
      const lines = commits.map(
        (c) => `${c.id} commit ${JSON.stringify(c).length} ${Math.max(40, Math.floor(JSON.stringify(c).length * 0.45))} 0`
      );
      return okResult(
        state,
        lines.join('\n'),
        'Verified object checksums and delta depths inside simulated pack index.'
      );
    }

    case 'update-index': {
      const addFlag = subArgs.includes('--add');
      const file = subArgs.find((a) => !a.startsWith('-'));
      if (!file || !(file in state.workingTree)) {
        return errResult(state, `error: ${file ?? ''}: cannot add to the index`, 'Specify an existing file in Working Directory.');
      }
      if (!addFlag && !(file in state.index)) {
        return errResult(state, `error: ${file}: cannot add to the index - missing --add option?`, 'Pass `--add` for untracked files.');
      }
      state.index[file] = state.workingTree[file];
      return okResult(state, '', `Updated \`.git/index\` entry for \`${file}\` directly via plumbing.`, ['working-to-index']);
    }

    case 'write-tree': {
      const treeId = createTreeAndBlobs(state, state.index);
      return okResult(state, treeId, `Wrote current Index snapshot into Tree object \`${treeId}\`.`);
    }

    case 'commit-tree': {
      const treeRev = subArgs[0];
      const pIdx = subArgs.indexOf('-p');
      const mIdx = subArgs.indexOf('-m');
      const parentId = pIdx !== -1 ? resolveRevision(state, subArgs[pIdx + 1] ?? '') : null;
      const msg = mIdx !== -1 ? subArgs[mIdx + 1] ?? 'plumbing commit' : 'plumbing commit';
      const treeObj = state.objects.trees[treeRev] ?? Object.values(state.objects.trees).find((t) => t.id.startsWith(treeRev ?? ''));
      if (!treeObj) {
        return errResult(state, `fatal: not a valid object name ${treeRev ?? ''}`, 'Specify a valid tree SHA-1 from `git write-tree`.', 128);
      }
      const snap: Record<string, string> = {};
      for (const entry of treeObj.entries) {
        snap[entry.name] = state.objects.blobs[entry.id]?.content ?? '';
      }
      const commit = createCommitObject(state, snap, parentId ? [parentId] : [], msg);
      return okResult(state, commit.id, `Created raw Commit object \`${commit.id}\` without moving any branch pointer.`);
    }

    case 'notes': {
      const action = subArgs[0] ?? 'list';
      if (action === 'add') {
        const mIdx = subArgs.indexOf('-m');
        const noteText = mIdx !== -1 ? subArgs[mIdx + 1] ?? '' : '';
        const target = subArgs.find((a, i) => i > 0 && !a.startsWith('-') && i !== mIdx + 1) ?? 'HEAD';
        const cid = resolveRevision(state, target);
        if (!cid) return errResult(state, `fatal: bad revision '${target}'`, 'Could not resolve target commit.', 128);
        state.notes[cid] = noteText;
        return okResult(state, '', `Attached note to commit \`${cid.slice(0, 7)}\`.`);
      }
      if (action === 'show') {
        const cid = resolveRevision(state, subArgs[1] ?? 'HEAD');
        if (!cid || !(cid in state.notes)) return errResult(state, 'error: no note found for object', 'No note attached to this commit.');
        return okResult(state, state.notes[cid], `Read note attached to \`${cid.slice(0, 7)}\`.`);
      }
      const lines = Object.entries(state.notes).map(([cid, text]) => `${cid.slice(0, 7)}: ${text}`);
      return okResult(state, lines.join('\n'), 'Listed commit notes (`refs/notes/commits`).');
    }

    case 'worktree': {
      const action = subArgs[0] ?? 'list';
      const headId = getHeadCommitId(state);
      if (action === 'list') {
        return okResult(
          state,
          `/workspace/gitverse-repo  ${headId?.slice(0, 7) ?? '0000000'} [${getCurrentBranch(state) ?? 'detached HEAD'}]`,
          'Listed active working trees sharing this `.git` repository.'
        );
      }
      return okResult(
        state,
        `Simulated worktree '${action}' validated. Switch to Real Sandbox Mode to test multi-directory worktrees on disk.`,
        `Explained \`git worktree ${action}\`.`
      );
    }

    case 'rerere': {
      const action = subArgs[0] ?? 'status';
      if (action === 'clear') return okResult(state, '', 'Cleared recorded conflict resolution cache in `.git/rr-cache`.');
      return okResult(
        state,
        state.mergeState?.conflicts.map((c) => c.path).join('\n') ?? '',
        'Inspected `rerere` (Reuse Recorded Resolution) conflict cache.'
      );
    }

    case 'archive': {
      const target = subArgs.find((a) => !a.startsWith('-')) ?? 'HEAD';
      const cid = resolveRevision(state, target);
      if (!cid) return errResult(state, `fatal: not a valid object name: ${target}`, 'Could not resolve revision.', 128);
      const files = Object.keys(state.objects.commits[cid].snapshot).sort();
      return okResult(
        state,
        `# Simulated archive manifest for ${cid.slice(0, 7)} (excluding .git/):\n` + files.join('\n'),
        `Generated clean release file archive from \`${target}\` without \`.git\` metadata.`
      );
    }

    case 'bundle': {
      const action = subArgs[0] ?? 'create';
      if (action === 'verify') {
        return okResult(state, 'The bundle records 1 ref(s) and is valid.', 'Verified offline Git bundle prerequisites.');
      }
      return okResult(
        state,
        `Enumerating objects: ${Object.keys(state.objects.commits).length}, done.\nBundle created (${subArgs[1] ?? 'repo.bundle'}).`,
        'Packed refs and reachable objects into a single portable offline `.bundle` file.'
      );
    }

    case 'sparse-checkout': {
      const action = subArgs[0] ?? 'list';
      return okResult(
        state,
        action === 'list' ? '/*' : `Updated sparse-checkout cone (${action}).`,
        `Simulated \`git sparse-checkout ${action}\` for large monorepo filtering.`
      );
    }

    case 'check-ignore': {
      const path = subArgs.find((a) => !a.startsWith('-'));
      if (!path) return errResult(state, 'fatal: no path specified', 'Provide a path to test against `.gitignore`.');
      const hit = matchGitignoreRule(state, path);
      if (!hit) {
        return errResult(state, '', `Path \`${path}\` is NOT ignored by \`.gitignore\`.`, 1);
      }
      return okResult(
        state,
        `.gitignore:${hit.line}:${hit.rule}\t${path}`,
        `Path \`${path}\` matched ignore rule \`${hit.rule}\` on line ${hit.line} of \`.gitignore\`.`
      );
    }

    case 'check-attr': {
      const attr = subArgs[0] ?? 'text';
      const path = subArgs[1] ?? 'README.md';
      return okResult(state, `${path}: ${attr}: unspecified`, `Checked \`.gitattributes\` for \`${path}\`.`);
    }

    case 'maintenance': {
      return okResult(
        state,
        'Running maintenance tasks: gc, commit-graph, incremental-repack... done.',
        'Simulated background repository maintenance optimization.'
      );
    }

    default:
      return errResult(
        state,
        `git: '${sub}' is not supported in Simulation Mode. Switch to Real Sandbox Mode to run full native Git.`,
        `\`git ${sub}\` is not implemented in the browser simulator; Real Sandbox Mode executes real \`git\`.`,
        1
      );
  }
}

function collectLinearRange(state: GitRepoState, baseId: string | null, tipId: string): GitCommit[] {
  const baseAncestors = baseId ? getAncestors(state, baseId) : new Set<string>();
  const chain: GitCommit[] = [];
  let curr: string | undefined = tipId;
  while (curr && !baseAncestors.has(curr)) {
    const c: GitCommit | undefined = state.objects.commits[curr];
    if (!c) break;
    chain.unshift(c);
    curr = c.parents[0];
  }
  return chain;
}

export function startRebaseExecution(
  prevState: GitRepoState,
  ontoId: string,
  ontoLabel: string,
  todo: RebaseTodoItem[]
): CommandResult {
  const state = cloneState(prevState);
  const origBranch = getCurrentBranch(state);
  const origHeadId = getHeadCommitId(state);
  if (!origHeadId) {
    return errResult(state, 'fatal: cannot rebase without HEAD commit', 'No HEAD commit.');
  }

  state.HEAD = { type: 'detached', commitId: ontoId };
  const ontoSnap = state.objects.commits[ontoId].snapshot;
  state.workingTree = { ...ontoSnap };
  state.index = { ...ontoSnap };
  state.rebaseState = {
    active: true,
    ontoId,
    ontoLabel,
    originalBranch: origBranch,
    originalHeadId: origHeadId,
    currentHeadId: ontoId,
    remaining: todo,
    replayedCommits: [],
    conflicts: [],
  };

  return continueRebaseLoop(state);
}

export function continueRebaseLoop(state: GitRepoState): CommandResult {
  const rb = state.rebaseState;
  if (!rb) return errResult(state, 'fatal: no rebase in progress', 'No active rebase.');

  // If resuming from conflict resolution, commit the staged index
  if (rb.conflicts.length > 0 && rb.conflicts.every((c) => c.isResolved)) {
    const item = rb.remaining.shift()!;
    const orig = state.objects.commits[item.commitId];
    const newCommit = createCommitObject(state, state.index, [rb.currentHeadId], item.message || orig.message);
    rb.currentHeadId = newCommit.id;
    rb.replayedCommits.push(newCommit.id);
    rb.conflicts = [];
  }

  while (rb.remaining.length > 0) {
    const item = rb.remaining[0];
    if (item.action === 'drop') {
      rb.remaining.shift();
      continue;
    }

    const orig = state.objects.commits[item.commitId];
    const baseSnap = orig.parents[0] ? state.objects.commits[orig.parents[0]]?.snapshot ?? {} : {};
    const currSnap = state.objects.commits[rb.currentHeadId].snapshot;

    if (item.action === 'squash' || item.action === 'fixup') {
      const prevId = rb.currentHeadId;
      const prevCommit = state.objects.commits[prevId];
      const { merged, conflicts } = threeWayMergeSnapshots(
        baseSnap,
        currSnap,
        orig.snapshot,
        prevCommit.shortId,
        orig.shortId
      );
      if (conflicts.length > 0) {
        state.workingTree = { ...merged };
        state.index = { ...merged };
        rb.conflicts = conflicts;
        return errResult(
          state,
          `CONFLICT (content): Merge conflict during rebase of ${orig.shortId}`,
          'Resolve conflict markers, `git add`, and run `git rebase --continue`.'
        );
      }
      const combinedMsg =
        item.action === 'squash' ? `${prevCommit.message}\n\n${item.message || orig.message}` : prevCommit.message;
      const squashed = createCommitObject(state, merged, prevCommit.parents, combinedMsg);
      rb.currentHeadId = squashed.id;
      rb.replayedCommits[rb.replayedCommits.length - 1] = squashed.id;
      state.workingTree = { ...merged };
      state.index = { ...merged };
      state.HEAD = { type: 'detached', commitId: squashed.id };
      rb.remaining.shift();
      continue;
    }

    // pick / reword / edit
    const { merged, conflicts } = threeWayMergeSnapshots(
      baseSnap,
      currSnap,
      orig.snapshot,
      rb.ontoLabel,
      orig.shortId
    );
    if (conflicts.length > 0) {
      state.workingTree = { ...merged };
      state.index = { ...merged };
      rb.conflicts = conflicts;
      return errResult(
        state,
        `CONFLICT (content): Merge conflict while replaying ${orig.shortId} (${orig.message})`,
        'Resolve conflict markers, `git add <file>`, then run `git rebase --continue`.'
      );
    }

    const newCommit = createCommitObject(state, merged, [rb.currentHeadId], item.message || orig.message);
    rb.currentHeadId = newCommit.id;
    rb.replayedCommits.push(newCommit.id);
    state.workingTree = { ...merged };
    state.index = { ...merged };
    state.HEAD = { type: 'detached', commitId: newCommit.id };
    rb.remaining.shift();
  }

  // Finish rebase: move branch pointer
  const finalId = rb.currentHeadId;
  if (rb.originalBranch) {
    state.branches[rb.originalBranch] = finalId;
    state.HEAD = { type: 'branch', ref: rb.originalBranch };
  } else {
    state.HEAD = { type: 'detached', commitId: finalId };
  }
  pushReflog(state, finalId, 'rebase (finish)', `returning to ${rb.originalBranch ?? 'HEAD'}`);
  const count = rb.replayedCommits.length;
  state.rebaseState = null;

  return okResult(
    state,
    `Successfully rebased and updated ${rb.originalBranch ? `refs/heads/${rb.originalBranch}` : 'HEAD'}.`,
    `Replayed ${count} commit(s) onto \`${rb.ontoLabel}\` with fresh SHA-1 commit IDs and updated parent pointers.`,
    ['rebase']
  );
}
