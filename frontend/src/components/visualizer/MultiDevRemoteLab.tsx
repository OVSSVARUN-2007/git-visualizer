import React, { useState } from 'react';
import { Users, UploadCloud, DownloadCloud, ShieldAlert, RotateCcw, GitCommit } from 'lucide-react';
import { executeGitCommand } from '@/engine/gitEngine';
import { createSampleRepo, cloneState } from '@/engine/repoHelpers';
import type { GitRepoState, RemoteRepoState } from '@/engine/types';
import { CommitGraphSvg } from './CommitGraphSvg';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

function createInitialSharedEnv(): { alice: GitRepoState; bob: GitRepoState; origin: RemoteRepoState } {
  const base = createSampleRepo('basic');
  const origin: RemoteRepoState = structuredClone(base.remotes['origin']);
  const alice = cloneState(base);
  const bob = cloneState(base);
  alice.config.userName = 'Alice';
  alice.config.userEmail = 'alice@gitverse.dev';
  bob.config.userName = 'Bob';
  bob.config.userEmail = 'bob@gitverse.dev';
  return { alice, bob, origin };
}

export function MultiDevRemoteLab() {
  const [env, setEnv] = useState(createInitialSharedEnv);
  const [log, setLog] = useState<string>(
    'Alice and Bob both cloned `origin/main`. Have Alice commit & push, then try Bob committing and pushing to trigger a real non-fast-forward conflict!'
  );

  const syncOrigin = (
    who: 'alice' | 'bob',
    nextPerson: GitRepoState,
    sharedOrigin: RemoteRepoState
  ) => {
    const updatedAlice = who === 'alice' ? nextPerson : cloneState(env.alice);
    const updatedBob = who === 'bob' ? nextPerson : cloneState(env.bob);
    updatedAlice.remotes['origin'] = structuredClone(sharedOrigin);
    updatedBob.remotes['origin'] = structuredClone(sharedOrigin);
    setEnv({ alice: updatedAlice, bob: updatedBob, origin: sharedOrigin });
  };

  const commitFor = (who: 'alice' | 'bob') => {
    const dev = cloneState(env[who]);
    const label = who === 'alice' ? 'Alice' : 'Bob';
    const step = dev.stepCounter + 1;
    const file = who === 'alice' ? 'alice.ts' : 'bob.ts';
    const r1 = executeGitCommand(dev, `echo "export const ${who}${step} = true;" > ${file}`);
    const r2 = executeGitCommand(r1.state, `git add ${file}`);
    const r3 = executeGitCommand(r2.state, `git commit -m "feat(${who}): work #${step}"`);
    syncOrigin(who, r3.state, env.origin);
    setLog(`${label} committed locally: ${r3.stdout.split('\n')[0]}`);
  };

  const runRemoteCmd = (who: 'alice' | 'bob', cmd: string) => {
    const dev = cloneState(env[who]);
    dev.remotes['origin'] = structuredClone(env.origin);
    const res = executeGitCommand(dev, cmd);
    const nextOrigin = structuredClone(res.state.remotes['origin'] ?? env.origin);
    syncOrigin(who, res.state, nextOrigin);
    setLog(`[${who.toUpperCase()}] $ ${cmd}\n${res.stdout || res.stderr}\n→ ${res.explanation}`);
  };

  const originTip = env.origin.branches['main']?.slice(0, 7) ?? '—';

  return (
    <section className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
          <h2 className="text-base font-bold">Multi-Developer Remote Sync (Alice vs Bob vs Origin)</h2>
          <Badge tone="purple" className="font-mono">origin/main: {originTip}</Badge>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setEnv(createInitialSharedEnv());
            setLog('Reset Alice, Bob, and shared `origin` repository.');
          }}
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset Team Lab
        </Button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Alice */}
        <div className="p-3.5 rounded-xl border border-[var(--git-blue)]/40 bg-[var(--bg-canvas)] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[var(--git-blue)]">Developer A: Alice</span>
            <Badge tone="blue" className="font-mono">
              main: {env.alice.branches['main']?.slice(0, 7)}
            </Badge>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant="secondary" onClick={() => commitFor('alice')}>
              <GitCommit className="w-3 h-3" aria-hidden="true" /> Commit
            </Button>
            <Button size="sm" variant="primary" onClick={() => runRemoteCmd('alice', 'git push origin main')}>
              <UploadCloud className="w-3 h-3" aria-hidden="true" /> Push
            </Button>
            <Button size="sm" variant="outline" onClick={() => runRemoteCmd('alice', 'git fetch origin')}>
              <DownloadCloud className="w-3 h-3" aria-hidden="true" /> Fetch
            </Button>
            <Button size="sm" variant="outline" onClick={() => runRemoteCmd('alice', 'git pull --rebase origin main')}>
              Pull --rebase
            </Button>
          </div>
          <CommitGraphSvg state={env.alice} height={240} compact title="Alice Local Repository" />
        </div>

        {/* Bob */}
        <div className="p-3.5 rounded-xl border border-[var(--git-green)]/40 bg-[var(--bg-canvas)] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[var(--git-green)]">Developer B: Bob</span>
            <Badge tone="green" className="font-mono">
              main: {env.bob.branches['main']?.slice(0, 7)}
            </Badge>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant="secondary" onClick={() => commitFor('bob')}>
              <GitCommit className="w-3 h-3" aria-hidden="true" /> Commit
            </Button>
            <Button size="sm" variant="primary" onClick={() => runRemoteCmd('bob', 'git push origin main')}>
              <UploadCloud className="w-3 h-3" aria-hidden="true" /> Push
            </Button>
            <Button size="sm" variant="outline" onClick={() => runRemoteCmd('bob', 'git fetch origin')}>
              <DownloadCloud className="w-3 h-3" aria-hidden="true" /> Fetch
            </Button>
            <Button size="sm" variant="outline" onClick={() => runRemoteCmd('bob', 'git pull --rebase origin main')}>
              Pull --rebase
            </Button>
            <Button size="sm" variant="secondary" onClick={() => runRemoteCmd('bob', 'git push --force-with-lease origin main')}>
              <ShieldAlert className="w-3 h-3 text-[var(--git-yellow)]" aria-hidden="true" /> --force-with-lease
            </Button>
          </div>
          <CommitGraphSvg state={env.bob} height={240} compact title="Bob Local Repository" />
        </div>
      </div>

      <pre className="p-3 rounded-lg bg-[#0b0f17] text-slate-200 text-xs font-mono overflow-x-auto whitespace-pre-wrap">
        {log}
      </pre>
    </section>
  );
}
