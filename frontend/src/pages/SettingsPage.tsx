import React, { useState } from 'react';
import { Settings, Trash2 } from 'lucide-react';
import { useGitverseStore } from '@/store/useGitverseStore';
import type { ColorSchemePreference } from '@/lib/theme';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

export function SettingsPage() {
  const {
    colorScheme,
    setColorScheme,
    terminalMode,
    setTerminalMode,
    resetAllProgress,
    resetRepo,
  } = useGitverseStore();

  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Customize appearance, default terminal execution mode, and local learning data.
        </p>
      </div>

      {/* 3-State Theme Selector (System / Light / Dark) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
            Appearance &amp; Color Scheme
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <p className="text-[var(--text-secondary)]">
            Choose Dark (developer default), Light, or System to follow your operating system preference.
          </p>
          <div className="flex flex-wrap gap-2">
            {([
              { id: 'dark', label: 'Dark' },
              { id: 'light', label: 'Light' },
              { id: 'system', label: 'System (Auto)' },
            ] as { id: ColorSchemePreference; label: string }[]).map((opt) => (
              <Button
                key={opt.id}
                size="sm"
                variant={colorScheme === opt.id ? 'primary' : 'outline'}
                onClick={() => setColorScheme(opt.id)}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Default Terminal Mode */}
      <Card>
        <CardHeader>
          <CardTitle>Interactive Terminal Default Mode</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <p className="text-[var(--text-secondary)]">
            Simulation Mode runs deterministically in your browser and animates graphs immediately. Real Sandbox Mode sends commands to the isolated backend Git sandbox.
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={terminalMode === 'simulation' ? 'primary' : 'outline'}
              onClick={() => setTerminalMode('simulation')}
            >
              Simulation Mode
            </Button>
            <Button
              size="sm"
              variant={terminalMode === 'real' ? 'success' : 'outline'}
              onClick={() => setTerminalMode('real')}
            >
              Real Sandbox Mode
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Data Management */}
      <Card>
        <CardHeader>
          <CardTitle>Reset Workspace &amp; Progress</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button size="sm" variant="secondary" onClick={() => resetRepo('branched')}>
            Reset Interactive Lab Repo
          </Button>
          <Button size="sm" variant="danger" onClick={() => setConfirmResetOpen(true)}>
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Clear All Learning Progress
          </Button>
        </CardContent>
      </Card>

      <Modal
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        title="Reset all learning progress?"
      >
        <div className="space-y-4 text-sm">
          <p className="text-[var(--text-secondary)]">
            This clears completed lessons, quiz scores, XP, bookmarks, and challenge completions stored locally.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" autoFocus onClick={() => setConfirmResetOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                resetAllProgress();
                setConfirmResetOpen(false);
              }}
            >
              Reset Progress
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
