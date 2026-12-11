import React, { useEffect, useState } from 'react';
import { FolderOpen, RefreshCw, Save, FilePlus2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

interface SandboxFileEntry {
  path: string;
  size: number;
}

interface RealSandboxFileDrawerProps {
  sessionId?: string;
}

export function RealSandboxFileDrawer({ sessionId = 'default-sandbox' }: RealSandboxFileDrawerProps) {
  const [files, setFiles] = useState<SandboxFileEntry[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [content, setContent] = useState<string>('');
  const [newPath, setNewPath] = useState<string>('');
  const [status, setStatus] = useState<string>('Connected to isolated backend sandbox workspace.');

  const refreshFiles = async () => {
    try {
      const resp = await fetch(`/api/v1/sandbox/files?session_id=${encodeURIComponent(sessionId)}`);
      if (!resp.ok) {
        setStatus('Could not list sandbox files (is backend running?).');
        return;
      }
      const data = await resp.json();
      setFiles(data.files ?? []);
      setStatus(`Loaded ${(data.files ?? []).length} real file(s) from sandbox.`);
    } catch {
      setStatus('Backend API unreachable for Real Sandbox files.');
    }
  };

  const openFile = async (path: string) => {
    setSelectedPath(path);
    try {
      const resp = await fetch(
        `/api/v1/sandbox/file?session_id=${encodeURIComponent(sessionId)}&path=${encodeURIComponent(path)}`
      );
      if (!resp.ok) return;
      const data = await resp.json();
      setContent(data.content ?? '');
    } catch {
      setStatus('Failed to read sandbox file.');
    }
  };

  const saveFile = async (pathToSave: string, textToSave: string) => {
    try {
      const resp = await fetch('/api/v1/sandbox/file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionId, path: pathToSave, content: textToSave }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setStatus(data.detail || 'Blocked writing file.');
        return;
      }
      setStatus(`Saved ${pathToSave} (${data.size} B) in real sandbox.`);
      await refreshFiles();
    } catch {
      setStatus('Failed to write sandbox file.');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPath.trim();
    if (!cleaned) return;
    setSelectedPath(cleaned);
    setContent(`// Sandbox file: ${cleaned}\n`);
    await saveFile(cleaned, `// Sandbox file: ${cleaned}\n`);
    setNewPath('');
  };

  useEffect(() => {
    void refreshFiles();
  }, [sessionId]);

  return (
    <div className="rounded-xl border border-[var(--git-green)]/40 bg-[var(--bg-surface)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FolderOpen className="w-4 h-4 text-[var(--git-green)]" aria-hidden="true" />
          <h2 className="text-sm font-semibold">Real Sandbox Workspace Files</h2>
          <Badge tone="green">{files.length} files</Badge>
        </div>
        <Button size="sm" variant="ghost" onClick={() => void refreshFiles()}>
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> Refresh
        </Button>
      </div>

      <form onSubmit={handleCreate} className="flex gap-2">
        <input
          type="text"
          value={newPath}
          onChange={(e) => setNewPath(e.target.value)}
          placeholder="Create real file (e.g. app.py)..."
          aria-label="Create real sandbox file"
          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
        />
        <Button type="submit" size="sm" variant="success">
          <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" /> New File
        </Button>
      </form>

      <div className="flex flex-wrap gap-1.5">
        {files.map((f) => (
          <button
            key={f.path}
            type="button"
            onClick={() => void openFile(f.path)}
            className={`px-2.5 py-1 rounded-md text-xs font-mono border cursor-pointer ${
              selectedPath === f.path
                ? 'border-[var(--git-green)] bg-[var(--git-green-soft)] text-[var(--git-green)]'
                : 'border-[var(--border-default)] bg-[var(--bg-canvas)]'
            }`}
          >
            {f.path} ({f.size}B)
          </button>
        ))}
      </div>

      {selectedPath && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-semibold">{selectedPath}</span>
            <Button size="sm" variant="primary" onClick={() => void saveFile(selectedPath, content)}>
              <Save className="w-3.5 h-3.5" aria-hidden="true" /> Save to Sandbox
            </Button>
          </div>
          <textarea
            rows={5}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            aria-label={`Sandbox file editor for ${selectedPath}`}
            className="w-full p-2.5 rounded-lg border border-[var(--border-strong)] bg-[#0b0f17] text-slate-100 font-mono text-xs"
          />
        </div>
      )}

      <p className="text-[11px] text-[var(--text-secondary)]">{status}</p>
    </div>
  );
}
