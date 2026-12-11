import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight, TerminalSquare, BookOpen, Compass, LifeBuoy } from 'lucide-react';
import { NAV_ITEMS } from './navigation';
import { ALL_LESSONS } from '@/data/curriculum';
import { ALL_GIT_COMMANDS } from '@/data/commands';
import { REAL_WORLD_SCENARIOS } from '@/data/scenariosAndReference';

interface PaletteItem {
  id: string;
  title: string;
  subtitle: string;
  group: 'Pages' | 'Commands' | 'Lessons' | 'Scenarios';
  to: string;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  const allItems = useMemo<PaletteItem[]>(() => {
    const pages: PaletteItem[] = NAV_ITEMS.map((n) => ({
      id: `page-${n.to}`,
      title: n.label,
      subtitle: n.section,
      group: 'Pages',
      to: n.to,
    }));
    const cmds: PaletteItem[] = ALL_GIT_COMMANDS.map((c) => ({
      id: `cmd-${c.id}`,
      title: c.name,
      subtitle: `${c.kind} · ${c.purpose}`,
      group: 'Commands',
      to: `/commands?cmd=${c.id}`,
    }));
    const lessons: PaletteItem[] = ALL_LESSONS.map((l) => ({
      id: `lesson-${l.id}`,
      title: l.title,
      subtitle: l.summary,
      group: 'Lessons',
      to: `/roadmap?lesson=${l.id}`,
    }));
    const scenarios: PaletteItem[] = REAL_WORLD_SCENARIOS.map((s) => ({
      id: `sc-${s.id}`,
      title: s.title,
      subtitle: s.symptom,
      group: 'Scenarios',
      to: '/scenarios',
    }));
    return [...pages, ...cmds, ...lessons, ...scenarios];
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 12);
    return allItems
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      )
      .slice(0, 15);
  }, [query, allItems]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 0);
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onDialogClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', onDialogClose);
    return () => dialog.removeEventListener('close', onDialogClose);
  }, [onClose]);

  const handleSelect = (item: PaletteItem) => {
    onClose();
    navigate(item.to);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && results[activeIdx]) {
      e.preventDefault();
      handleSelect(results[activeIdx]);
    }
  };

  const iconForGroup = (group: PaletteItem['group']) => {
    if (group === 'Commands') return <TerminalSquare className="w-3.5 h-3.5 text-[var(--git-orange)]" aria-hidden="true" />;
    if (group === 'Lessons') return <BookOpen className="w-3.5 h-3.5 text-[var(--git-blue)]" aria-hidden="true" />;
    if (group === 'Scenarios') return <LifeBuoy className="w-3.5 h-3.5 text-[var(--git-red)]" aria-hidden="true" />;
    return <Compass className="w-3.5 h-3.5 text-[var(--git-green)]" aria-hidden="true" />;
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="Quick navigation and search"
      {...({ closedby: 'any' } as Record<string, string>)}
      onKeyDown={handleKeyDown}
    >
      <div className="p-3 border-b border-[var(--border-default)] flex items-center gap-2.5">
        <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Jump to page, Git command, lesson, or rescue scenario..."
          aria-label="Search GITVERSE"
          className="flex-1 bg-transparent text-sm outline-none"
        />
        <kbd className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-muted)]">
          ESC
        </kbd>
      </div>

      <div className="max-h-80 overflow-y-auto p-2 space-y-1">
        {results.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleSelect(item)}
            onMouseEnter={() => setActiveIdx(idx)}
            className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between gap-3 cursor-pointer transition-colors ${
              idx === activeIdx
                ? 'bg-[var(--git-orange-soft)] text-[var(--text-primary)]'
                : 'hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {iconForGroup(item.group)}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                  {item.title}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] truncate">{item.subtitle}</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                {item.group}
              </span>
              <ArrowRight className="w-3 h-3 text-[var(--text-muted)]" aria-hidden="true" />
            </div>
          </button>
        ))}

        {results.length === 0 && (
          <div className="py-8 text-center text-xs text-[var(--text-muted)]">
            No matching pages, commands, or lessons found.
          </div>
        )}
      </div>
    </dialog>
  );
}
