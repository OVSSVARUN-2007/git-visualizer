import {
  LayoutDashboard,
  Sparkles,
  Map,
  Layers,
  TerminalSquare,
  GitGraph,
  Terminal,
  GitBranch,
  GitMerge,
  GitPullRequestDraft,
  Cpu,
  Users,
  Workflow,
  AlertTriangle,
  Award,
  FlaskConical,
  Swords,
  LifeBuoy,
  Wrench,
  BookOpen,
  FileCode2,
  TrendingUp,
  User,
  Settings,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  section: 'Learn' | 'Visual Labs' | 'Practice & Scenarios' | 'Reference' | 'Account';
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Home / Dashboard', icon: LayoutDashboard, section: 'Learn' },
  { to: '/easy-guide', label: 'Easy Start (5-Min Story)', icon: Sparkles, section: 'Learn' },
  { to: '/roadmap', label: 'Learning Roadmap', icon: Map, section: 'Learn' },
  { to: '/fundamentals', label: 'Git Fundamentals', icon: Layers, section: 'Learn' },
  { to: '/commands', label: 'Git Command Explorer', icon: TerminalSquare, section: 'Learn' },

  { to: '/visualizer', label: 'Git Visualizer', icon: GitGraph, section: 'Visual Labs' },
  { to: '/experiments', label: 'Files & Experiments Lab', icon: FlaskConical, section: 'Visual Labs' },
  { to: '/terminal', label: 'Interactive Git Terminal', icon: Terminal, section: 'Visual Labs' },
  { to: '/branches', label: 'Branch Playground', icon: GitBranch, section: 'Visual Labs' },
  { to: '/merge', label: 'Merge Simulator', icon: GitMerge, section: 'Visual Labs' },
  { to: '/rebase', label: 'Rebase Simulator', icon: GitPullRequestDraft, section: 'Visual Labs' },
  { to: '/internals', label: 'Git Internals Explorer', icon: Cpu, section: 'Visual Labs' },
  { to: '/conflicts', label: 'Conflict Resolution Lab', icon: AlertTriangle, section: 'Visual Labs' },

  { to: '/collaboration', label: 'GitHub Collaboration', icon: Users, section: 'Practice & Scenarios' },
  { to: '/workflows', label: 'Git Workflow Academy', icon: Workflow, section: 'Practice & Scenarios' },
  { to: '/practice', label: 'Practice Arena', icon: Swords, section: 'Practice & Scenarios' },
  { to: '/scenarios', label: 'Real-world Scenarios', icon: LifeBuoy, section: 'Practice & Scenarios' },
  { to: '/exam', label: 'Certification Exam', icon: Award, section: 'Practice & Scenarios' },

  { to: '/troubleshooting', label: 'Git Troubleshooting', icon: Wrench, section: 'Reference' },
  { to: '/glossary', label: 'Git Glossary', icon: BookOpen, section: 'Reference' },
  { to: '/cheatsheets', label: 'Cheat Sheets', icon: FileCode2, section: 'Reference' },

  { to: '/progress', label: 'Progress Dashboard', icon: TrendingUp, section: 'Account' },
  { to: '/profile', label: 'User Profile', icon: User, section: 'Account' },
  { to: '/settings', label: 'Settings', icon: Settings, section: 'Account' },
];
