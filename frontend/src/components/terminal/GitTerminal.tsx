import React, { useEffect, useRef, useState } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { Terminal, ShieldCheck, Cpu, RotateCcw, Send } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

export type TerminalMode = 'simulation' | 'real';

interface GitTerminalProps {
  mode: TerminalMode;
  onModeChange?: (mode: TerminalMode) => void;
  branchLabel: string;
  onExecuteSimulation: (command: string) => {
    ok: boolean;
    stdout: string;
    stderr: string;
    explanation: string;
  };
  onReset?: () => void;
  sandboxSessionId?: string;
  externalCommandTrigger?: { id: number; command: string } | null;
}

const SUGGESTED_COMMANDS = [
  'git status',
  'git add .',
  'git commit -m "feat: update"',
  'git branch feature',
  'git switch feature',
  'git log --oneline --graph',
  'git reflog',
];

export function GitTerminal({
  mode,
  onModeChange,
  branchLabel,
  onExecuteSimulation,
  onReset,
  sandboxSessionId = 'default-sandbox',
  externalCommandTrigger,
}: GitTerminalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<XTerm | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const inputBufferRef = useRef('');
  const historyRef = useRef<string[]>([]);
  const historyIdxRef = useRef(-1);

  const [fallbackInput, setFallbackInput] = useState('');
  const [sandboxStatus, setSandboxStatus] = useState<'ready' | 'running' | 'offline'>('ready');
  const [lastExplanation, setLastExplanation] = useState<string>(
    'Simulation Mode is active. Type any Git command or click a quick-command chip.'
  );

  const modeRef = useRef(mode);
  modeRef.current = mode;
  const branchRef = useRef(branchLabel);
  branchRef.current = branchLabel;
  const simExecutorRef = useRef(onExecuteSimulation);
  simExecutorRef.current = onExecuteSimulation;
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (mode !== 'real' || typeof WebSocket === 'undefined') {
      wsRef.current?.close();
      wsRef.current = null;
      return;
    }
    try {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/api/v1/sandbox/ws/${sandboxSessionId}`);
      ws.onopen = () => setSandboxStatus('ready');
      ws.onerror = () => setSandboxStatus('ready'); // HTTP fallback still works
      wsRef.current = ws;
      return () => {
        ws.close();
        wsRef.current = null;
      };
    } catch {
      return;
    }
  }, [mode, sandboxSessionId]);

  const writePrompt = (term: XTerm) => {
    const tag = modeRef.current === 'real' ? '\x1b[32m[REAL-SANDBOX]\x1b[0m' : '\x1b[33m[SIM]\x1b[0m';
    term.write(`\r\n${tag} \x1b[36mgitverse\x1b[0m (\x1b[35m${branchRef.current}\x1b[0m) $ `);
  };

  const runLine = async (rawLine: string) => {
    const cmd = rawLine.trim();
    const term = termRef.current;
    if (!cmd) {
      if (term) writePrompt(term);
      return;
    }

    historyRef.current.unshift(cmd);
    historyIdxRef.current = -1;

    if (cmd === 'clear') {
      term?.clear();
      if (term) writePrompt(term);
      return;
    }

    if (modeRef.current === 'simulation') {
      const res = simExecutorRef.current(cmd);
      if (term) {
        if (res.stdout) {
          term.write('\r\n' + res.stdout.replace(/\n/g, '\r\n'));
        }
        if (res.stderr) {
          term.write('\r\n\x1b[31m' + res.stderr.replace(/\n/g, '\r\n') + '\x1b[0m');
        }
        writePrompt(term);
      }
      if (res.explanation) {
        setLastExplanation(res.explanation);
      }
      return;
    }

    // Real Execution Mode -> isolated FastAPI Git sandbox (WebSocket when open, HTTP fallback)
    setSandboxStatus('running');
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        const data = await new Promise<{
          ok?: boolean;
          exit_code?: number;
          stdout?: string;
          stderr?: string;
          isolation_mode?: string;
        }>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('WS timeout')), 6000);
          ws.onmessage = (ev) => {
            clearTimeout(timer);
            resolve(JSON.parse(String(ev.data)));
          };
          ws.send(cmd);
        });
        setSandboxStatus('ready');
        if (term) {
          if (data.stdout) term.write('\r\n' + String(data.stdout).replace(/\n/g, '\r\n'));
          if (data.stderr) term.write('\r\n\x1b[31m' + String(data.stderr).replace(/\n/g, '\r\n') + '\x1b[0m');
          writePrompt(term);
        }
        setLastExplanation(
          `Executed real \`git\` over WebSocket inside ${data.isolation_mode ?? 'sandbox'} (exit ${data.exit_code ?? 0}).`
        );
        return;
      } catch {
        // Fallback to HTTP POST /api/v1/sandbox/exec
      }
    }

    try {
      const resp = await fetch('/api/v1/sandbox/exec', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sandboxSessionId, command: cmd }),
      });
      const data = await resp.json();
      setSandboxStatus('ready');
      if (term) {
        if (data.stdout) term.write('\r\n' + String(data.stdout).replace(/\n/g, '\r\n'));
        if (data.stderr) term.write('\r\n\x1b[31m' + String(data.stderr).replace(/\n/g, '\r\n') + '\x1b[0m');
        if (!resp.ok && data.detail) {
          term.write(`\r\n\x1b[31mSandbox blocked/error: ${data.detail}\x1b[0m`);
        }
        writePrompt(term);
      }
      setLastExplanation(
        data.isolation_mode
          ? `Executed real \`git\` inside ${data.isolation_mode} (exit ${data.exit_code ?? resp.status}).`
          : `Real sandbox responded (HTTP ${resp.status}).`
      );
    } catch {
      setSandboxStatus('offline');
      if (term) {
        term.write(
          '\r\n\x1b[31mReal Sandbox backend is unreachable at /api/v1/sandbox/exec. Start FastAPI backend or switch to Simulation Mode.\x1b[0m'
        );
        writePrompt(term);
      }
      setLastExplanation(
        'Real Sandbox Mode requires the FastAPI backend running on port 8000. Simulation Mode works offline in-browser.'
      );
    }
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const term = new XTerm({
      cursorBlink: true,
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: 13,
      lineHeight: 1.35,
      theme: {
        background: '#0b0f17',
        foreground: '#e2e8f0',
        cursor: '#f05032',
        selectionBackground: '#334155',
      },
      rows: 14,
    });
    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);

    try {
      term.open(el);
      fitAddon.fit();
    } catch {
      // jsdom / headless test fallback
    }

    termRef.current = term;
    fitRef.current = fitAddon;

    term.writeln('\x1b[1;38;2;240;80;50mGITVERSE Interactive Terminal\x1b[0m — type `help` or a `git` command.');
    writePrompt(term);

    const disp = term.onData((data) => {
      if (data === '\r') {
        const line = inputBufferRef.current;
        inputBufferRef.current = '';
        void runLine(line);
      } else if (data === '\x7f') {
        if (inputBufferRef.current.length > 0) {
          inputBufferRef.current = inputBufferRef.current.slice(0, -1);
          term.write('\b \b');
        }
      } else if (data === '\x1b[A') {
        // Up arrow
        const nextIdx = Math.min(historyRef.current.length - 1, historyIdxRef.current + 1);
        if (nextIdx >= 0 && historyRef.current[nextIdx]) {
          while (inputBufferRef.current.length > 0) {
            inputBufferRef.current = inputBufferRef.current.slice(0, -1);
            term.write('\b \b');
          }
          historyIdxRef.current = nextIdx;
          inputBufferRef.current = historyRef.current[nextIdx];
          term.write(inputBufferRef.current);
        }
      } else if (data === '\x03') {
        inputBufferRef.current = '';
        term.write('^C');
        writePrompt(term);
      } else if (data >= ' ') {
        inputBufferRef.current += data;
        term.write(data);
      }
    });

    const onResize = () => {
      try {
        fitAddon.fit();
      } catch {
        // ignore resize errors when hidden
      }
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      disp.dispose();
      term.dispose();
    };
  }, []);

  useEffect(() => {
    if (externalCommandTrigger?.command) {
      termRef.current?.write(externalCommandTrigger.command);
      void runLine(externalCommandTrigger.command);
    }
  }, [externalCommandTrigger]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fallbackInput.trim()) return;
    termRef.current?.write(fallbackInput);
    void runLine(fallbackInput);
    setFallbackInput('');
  };

  return (
    <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-hidden">
      {/* Terminal header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--border-default)] bg-[var(--bg-elevated)]/70">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-wider">Git Terminal</span>
          {mode === 'simulation' ? (
            <Badge tone="yellow">
              <Cpu className="w-3 h-3" aria-hidden="true" /> Simulation Mode
            </Badge>
          ) : (
            <Badge tone={sandboxStatus === 'offline' ? 'red' : 'green'}>
              <ShieldCheck className="w-3 h-3" aria-hidden="true" /> Real Sandbox ({sandboxStatus})
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          {onModeChange && (
            <div className="inline-flex rounded-lg border border-[var(--border-strong)] p-0.5 bg-[var(--bg-canvas)]">
              <button
                type="button"
                onClick={() => onModeChange('simulation')}
                className={`px-2.5 py-1 text-xs rounded-md font-medium cursor-pointer transition-colors ${
                  mode === 'simulation'
                    ? 'bg-[var(--git-orange)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Simulation
              </button>
              <button
                type="button"
                onClick={() => onModeChange('real')}
                className={`px-2.5 py-1 text-xs rounded-md font-medium cursor-pointer transition-colors ${
                  mode === 'real'
                    ? 'bg-[var(--git-green)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Real Sandbox
              </button>
            </div>
          )}
          {(onReset || mode === 'real') && (
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                if (mode === 'real') {
                  try {
                    await fetch(`/api/v1/sandbox/reset?session_id=${encodeURIComponent(sandboxSessionId)}`, {
                      method: 'POST',
                    });
                    setLastExplanation('Reset isolated Real Git Sandbox workspace.');
                  } catch {
                    setSandboxStatus('offline');
                  }
                }
                onReset?.();
              }}
              title="Reset workspace"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset
            </Button>
          )}
        </div>
      </div>

      {/* Mode disclaimer banner */}
      <div className="px-4 py-1.5 text-[11px] bg-[#0f1624] text-slate-300 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <span>
          {mode === 'simulation'
            ? 'Deterministic in-browser Git engine — updates visualizers live without a backend.'
            : 'Isolated real Git sandbox — executes actual `git` in a disposable workspace with network disabled.'}
        </span>
      </div>

      {/* xterm.js mount */}
      <div ref={containerRef} className="w-full bg-[#0b0f17] px-2 py-2 min-h-[240px]" />

      {/* Accessible command input bar + quick chips */}
      <div className="p-3 border-t border-[var(--border-default)] bg-[var(--bg-elevated)]/40 space-y-2.5">
        <form onSubmit={handleManualSubmit} className="flex gap-2">
          <input
            type="text"
            value={fallbackInput}
            onChange={(e) => setFallbackInput(e.target.value)}
            placeholder="Type a command (e.g. git status) and press Enter..."
            aria-label="Git command input"
            className="flex-1 min-w-0 px-3 py-1.5 text-xs font-mono rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
          />
          <Button type="submit" variant="primary" size="sm">
            <Send className="w-3.5 h-3.5" aria-hidden="true" /> Run
          </Button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_COMMANDS.map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => {
                termRef.current?.write(cmd);
                void runLine(cmd);
              }}
              className="px-2 py-0.5 text-[11px] font-mono rounded border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--git-orange)] cursor-pointer transition-colors"
            >
              {cmd}
            </button>
          ))}
        </div>

        <div className="text-xs text-[var(--text-secondary)] bg-[var(--bg-canvas)] px-3 py-2 rounded-lg border border-[var(--border-default)]">
          <strong className="text-[var(--git-orange)]">What happened:</strong> {lastExplanation}
        </div>
      </div>
    </div>
  );
}
