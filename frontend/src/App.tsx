import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { NAV_ITEMS } from '@/components/layout/navigation';

const DashboardPage = lazy(() => import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const EasyGuidePage = lazy(() => import('@/pages/EasyGuidePage').then((m) => ({ default: m.EasyGuidePage })));
const RoadmapPage = lazy(() => import('@/pages/RoadmapPage').then((m) => ({ default: m.RoadmapPage })));
const FundamentalsPage = lazy(() => import('@/pages/FundamentalsPage').then((m) => ({ default: m.FundamentalsPage })));
const CommandExplorerPage = lazy(() => import('@/pages/CommandExplorerPage').then((m) => ({ default: m.CommandExplorerPage })));
const VisualizerPage = lazy(() => import('@/pages/VisualizerPage').then((m) => ({ default: m.VisualizerPage })));
const ExperimentsLabPage = lazy(() => import('@/pages/ExperimentsLabPage').then((m) => ({ default: m.ExperimentsLabPage })));
const TerminalPage = lazy(() => import('@/pages/TerminalPage').then((m) => ({ default: m.TerminalPage })));
const BranchPlaygroundPage = lazy(() => import('@/pages/BranchPlaygroundPage').then((m) => ({ default: m.BranchPlaygroundPage })));
const MergeSimulatorPage = lazy(() => import('@/pages/MergeSimulatorPage').then((m) => ({ default: m.MergeSimulatorPage })));
const RebaseSimulatorPage = lazy(() => import('@/pages/RebaseSimulatorPage').then((m) => ({ default: m.RebaseSimulatorPage })));
const InternalsExplorerPage = lazy(() => import('@/pages/InternalsExplorerPage').then((m) => ({ default: m.InternalsExplorerPage })));
const CollaborationPage = lazy(() => import('@/pages/CollaborationPage').then((m) => ({ default: m.CollaborationPage })));
const WorkflowAcademyPage = lazy(() => import('@/pages/WorkflowAcademyPage').then((m) => ({ default: m.WorkflowAcademyPage })));
const ConflictLabPage = lazy(() => import('@/pages/ConflictLabPage').then((m) => ({ default: m.ConflictLabPage })));
const PracticeArenaPage = lazy(() => import('@/pages/PracticeArenaPage').then((m) => ({ default: m.PracticeArenaPage })));
const ScenariosPage = lazy(() => import('@/pages/ScenariosPage').then((m) => ({ default: m.ScenariosPage })));
const CertificationExamPage = lazy(() => import('@/pages/CertificationExamPage').then((m) => ({ default: m.CertificationExamPage })));
const TroubleshootingPage = lazy(() => import('@/pages/TroubleshootingPage').then((m) => ({ default: m.TroubleshootingPage })));
const GlossaryPage = lazy(() => import('@/pages/GlossaryPage').then((m) => ({ default: m.GlossaryPage })));
const CheatSheetsPage = lazy(() => import('@/pages/CheatSheetsPage').then((m) => ({ default: m.CheatSheetsPage })));
const ProgressPage = lazy(() => import('@/pages/ProgressPage').then((m) => ({ default: m.ProgressPage })));
const ProfilePage = lazy(() => import('@/pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const SettingsPage = lazy(() => import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));

function TitleUpdater() {
  const location = useLocation();
  useEffect(() => {
    const match = NAV_ITEMS.find((n) =>
      n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to)
    );
    document.title = match ? `${match.label} | GITVERSE` : 'GITVERSE';
  }, [location.pathname]);
  return null;
}

function PageFallback() {
  return (
    <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
      Loading GITVERSE module...
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <TitleUpdater />
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/easy-guide" element={<EasyGuidePage />} />
            <Route path="/roadmap" element={<RoadmapPage />} />
            <Route path="/fundamentals" element={<FundamentalsPage />} />
            <Route path="/commands" element={<CommandExplorerPage />} />
            <Route path="/visualizer" element={<VisualizerPage />} />
            <Route path="/experiments" element={<ExperimentsLabPage />} />
            <Route path="/terminal" element={<TerminalPage />} />
            <Route path="/branches" element={<BranchPlaygroundPage />} />
            <Route path="/merge" element={<MergeSimulatorPage />} />
            <Route path="/rebase" element={<RebaseSimulatorPage />} />
            <Route path="/internals" element={<InternalsExplorerPage />} />
            <Route path="/collaboration" element={<CollaborationPage />} />
            <Route path="/workflows" element={<WorkflowAcademyPage />} />
            <Route path="/conflicts" element={<ConflictLabPage />} />
            <Route path="/practice" element={<PracticeArenaPage />} />
            <Route path="/scenarios" element={<ScenariosPage />} />
            <Route path="/exam" element={<CertificationExamPage />} />
            <Route path="/troubleshooting" element={<TroubleshootingPage />} />
            <Route path="/glossary" element={<GlossaryPage />} />
            <Route path="/cheatsheets" element={<CheatSheetsPage />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
