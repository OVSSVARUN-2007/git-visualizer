import React, { useState } from 'react';
import { User, LogOut, Shield } from 'lucide-react';
import { computeEarnedBadges, useGitverseStore } from '@/store/useGitverseStore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

export function ProfilePage() {
  const {
    user,
    xp,
    completedLessonIds,
    studiedCommandIds,
    completedChallengeIds,
    completedScenarioIds,
    setAuthSession,
  } = useGitverseStore();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  const badges = computeEarnedBadges({
    completedLessonIds,
    studiedCommandIds,
    completedChallengeIds,
    completedScenarioIds,
    xp,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('Connecting to GITVERSE auth service...');
    try {
      const endpoint = mode === 'login' ? '/api/v1/auth/login' : '/api/v1/auth/register';
      const payload = mode === 'login' ? { email, password } : { username, email, password };
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setStatus(data.detail || 'Authentication failed.');
        return;
      }
      setAuthSession(data.user, data.access_token);
      setStatus(`Signed in as ${data.user.username}.`);
    } catch {
      setStatus('Backend API offline — progress continues locally in browser storage.');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">User Profile</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Manage your learner profile, sync progress across devices, and review earned milestones.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-4 h-4 text-[var(--git-orange)]" aria-hidden="true" />
              Account Session
            </CardTitle>
            <Badge tone={user ? 'green' : 'neutral'}>{user ? 'Authenticated' : 'Local Guest'}</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {user ? (
              <div className="space-y-3 text-sm">
                <div><strong>Username:</strong> {user.username}</div>
                <div><strong>Email:</strong> {user.email}</div>
                <div><strong>Role:</strong> {user.role}</div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setAuthSession(null, null);
                    setStatus('Signed out.');
                  }}
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" /> Sign Out
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3 text-xs">
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant={mode === 'login' ? 'primary' : 'secondary'} onClick={() => setMode('login')}>
                    Sign In
                  </Button>
                  <Button type="button" size="sm" variant={mode === 'register' ? 'primary' : 'secondary'} onClick={() => setMode('register')}>
                    Create Account
                  </Button>
                </div>

                {mode === 'register' && (
                  <label className="block space-y-1">
                    <span>Username</span>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                    />
                  </label>
                )}

                <label className="block space-y-1">
                  <span>Email</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                  />
                </label>

                <label className="block space-y-1">
                  <span>Password</span>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                  />
                </label>

                <Button type="submit" variant="primary" size="sm">
                  <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                  {mode === 'login' ? 'Sign In' : 'Register'}
                </Button>
              </form>
            )}
            {status && <p className="text-xs text-[var(--text-secondary)]">{status}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Learner Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex justify-between"><span>Total XP</span><strong className="font-mono text-[var(--git-orange)]">{xp}</strong></div>
            <div className="flex justify-between"><span>Lessons Completed</span><strong className="font-mono">{completedLessonIds.length}</strong></div>
            <div className="flex justify-between"><span>Commands Studied</span><strong className="font-mono">{studiedCommandIds.length}</strong></div>
            <div className="flex justify-between"><span>Challenges Passed</span><strong className="font-mono">{completedChallengeIds.length}</strong></div>
            <div className="flex justify-between"><span>Scenarios Solved</span><strong className="font-mono">{completedScenarioIds.length}</strong></div>
            <div className="pt-2 border-t border-[var(--border-default)]">
              <div className="font-semibold mb-1.5">Earned Badges</div>
              <div className="flex flex-wrap gap-1.5">
                {badges.filter((b) => b.earned).map((b) => (
                  <Badge key={b.id} tone="green">{b.name}</Badge>
                ))}
                {badges.every((b) => !b.earned) && (
                  <span className="text-[var(--text-muted)]">Complete lessons or challenges to earn badges.</span>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
