import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import { Menu, X, Flame, ChevronRight, Sun, Moon, GitBranch, Search } from 'lucide-react';
import { NAV_ITEMS } from './navigation';
import { CommandPalette } from './CommandPalette';
import { ALL_LESSONS } from '@/data/curriculum';
import { useGitverseStore } from '@/store/useGitverseStore';
import { resolveEffectiveScheme } from '@/lib/theme';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

const SECTIONS: Array<'Learn' | 'Visual Labs' | 'Practice & Scenarios' | 'Reference' | 'Account'> = [
  'Learn',
  'Visual Labs',
  'Practice & Scenarios',
  'Reference',
  'Account',
];

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
  const {
    completedLessonIds,
    xp,
    streakDays,
    colorScheme,
    setColorScheme,
    user,
  } = useGitverseStore();

  const currentNav =
    NAV_ITEMS.find((n) =>
      n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to)
    ) ?? NAV_ITEMS[0];

  const completionPct = Math.round(
    (completedLessonIds.length / Math.max(1, ALL_LESSONS.length)) * 100
  );

  const effectiveScheme = resolveEffectiveScheme(colorScheme);
  const toggleTheme = () => {
    setColorScheme(effectiveScheme === 'dark' ? 'light' : 'dark');
  };

  const renderNavLinks = (onSelect?: () => void) => (
    <div className="space-y-5 py-3">
      {SECTIONS.map((sec) => {
        const items = NAV_ITEMS.filter((i) => i.section === sec);
        return (
          <div key={sec}>
            <div className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {sec}
            </div>
            <ul className="space-y-0.5">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === '/'}
                      onClick={onSelect}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                          isActive
                            ? 'bg-[var(--git-orange-soft)] text-[var(--git-orange)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="visually-hidden fixed top-3 left-3 z-50 px-3 py-2 rounded-lg bg-[var(--git-orange)] text-white text-xs font-semibold"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-[var(--border-default)] bg-[var(--bg-surface)] sticky top-0 h-screen">
        <div className="px-4 py-4 border-b border-[var(--border-default)] flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[var(--git-orange)] flex items-center justify-center text-white">
            <GitBranch className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm tracking-tight leading-none">GITVERSE</div>
            <div className="text-[11px] text-[var(--text-muted)] mt-1 truncate">
              Visualize Everything
            </div>
          </div>
        </div>

        <nav aria-label="Primary" className="flex-1 overflow-y-auto px-2">
          {renderNavLinks()}
        </nav>

        <div className="p-3 border-t border-[var(--border-default)] bg-[var(--bg-elevated)]/40 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-secondary)]">Curriculum</span>
            <span className="font-mono font-semibold text-[var(--git-green)]">{completionPct}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <div
              className="h-full bg-[var(--git-green)] transition-all"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-[var(--bg-surface)] border-r border-[var(--border-default)] h-full flex flex-col z-10">
            <div className="px-4 py-3.5 border-b border-[var(--border-default)] flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm">
                <GitBranch className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
                GITVERSE
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>
            <nav aria-label="Mobile" className="flex-1 overflow-y-auto px-2">
              {renderNavLinks(() => setMobileOpen(false))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur-sm px-4 lg:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="outline"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </Button>

            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] min-w-0">
              <Link to="/" className="hover:text-[var(--text-primary)] font-medium">
                GITVERSE
              </Link>
              <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
              <span className="text-[var(--text-primary)] font-medium truncate">
                {currentNav.label}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPaletteOpen(true)}
              className="hidden md:inline-flex text-xs text-[var(--text-secondary)] gap-2"
              aria-label="Open quick command palette"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Quick Jump</span>
              <kbd className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-[var(--bg-elevated)] border border-[var(--border-default)]">
                Ctrl+K
              </kbd>
            </Button>
            <Badge tone="orange" className="font-mono">
              <Flame className="w-3 h-3" aria-hidden="true" /> {xp} XP
            </Badge>
            <Badge tone="blue" className="hidden sm:inline-flex">
              {streakDays}d streak
            </Badge>
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={`Switch to ${effectiveScheme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Theme: ${effectiveScheme}`}
            >
              {effectiveScheme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </Button>
            <Link
              to="/profile"
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-default)] text-xs font-medium hover:bg-[var(--bg-elevated)]"
            >
              {user ? user.username : 'Guest Learner'}
            </Link>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
