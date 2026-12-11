import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { CHEAT_SHEETS } from '@/data/scenariosAndReference';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

export function CheatSheetsPage() {
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopied(cmd);
      setTimeout(() => setCopied(null), 1400);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Git Cheat Sheets</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Categorized quick-reference commands ready to copy into your terminal.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {CHEAT_SHEETS.map((sheet) => (
          <section
            key={sheet.title}
            className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{sheet.title}</h2>
              <Badge tone={sheet.color}>{sheet.items.length} commands</Badge>
            </div>
            <div className="space-y-2">
              {sheet.items.map((item) => (
                <div
                  key={item.cmd}
                  className="p-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <code className="text-xs font-mono font-semibold text-[var(--git-orange)] block truncate">
                      {item.cmd}
                    </code>
                    <span className="text-xs text-[var(--text-secondary)]">{item.desc}</span>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => copy(item.cmd)}
                    aria-label={`Copy ${item.cmd}`}
                  >
                    {copied === item.cmd ? <Check className="w-3.5 h-3.5 text-[var(--git-green)]" /> : <Copy className="w-3.5 h-3.5" />}
                  </Button>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
