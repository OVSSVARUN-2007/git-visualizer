import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { NAV_ITEMS } from '@/components/layout/navigation';
import { DashboardPage } from '@/pages/DashboardPage';
import { RoadmapPage } from '@/pages/RoadmapPage';
import { FundamentalsPage } from '@/pages/FundamentalsPage';
import { CommandExplorerPage } from '@/pages/CommandExplorerPage';
import { VisualizerPage } from '@/pages/VisualizerPage';
import { TerminalPage } from '@/pages/TerminalPage';
import { BranchPlaygroundPage } from '@/pages/BranchPlaygroundPage';
import { MergeSimulatorPage } from '@/pages/MergeSimulatorPage';
import { RebaseSimulatorPage } from '@/pages/RebaseSimulatorPage';
import { InternalsExplorerPage } from '@/pages/InternalsExplorerPage';
import { CollaborationPage } from '@/pages/CollaborationPage';
import { WorkflowAcademyPage } from '@/pages/WorkflowAcademyPage';
import { ConflictLabPage } from '@/pages/ConflictLabPage';
import { PracticeArenaPage } from '@/pages/PracticeArenaPage';
import { ScenariosPage } from '@/pages/ScenariosPage';
import { TroubleshootingPage } from '@/pages/TroubleshootingPage';
import { GlossaryPage } from '@/pages/GlossaryPage';
import { CheatSheetsPage } from '@/pages/CheatSheetsPage';
import { ProgressPage } from '@/pages/ProgressPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { SettingsPage } from '@/pages/SettingsPage';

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

export function App() {
  return (
    <BrowserRouter>
      <TitleUpdater />
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/roadmap" element={<RoadmapPage />} />
          <Route path="/fundamentals" element={<FundamentalsPage />} />
          <Route path="/commands" element={<CommandExplorerPage />} />
          <Route path="/visualizer" element={<VisualizerPage />} />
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
          <Route path="/troubleshooting" element={<TroubleshootingPage />} />
          <Route path="/glossary" element={<GlossaryPage />} />
          <Route path="/cheatsheets" element={<CheatSheetsPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
