import { Navigate, Route, Routes } from 'react-router-dom';
import { Sidebar } from './dashboard/Sidebar';
import { DashboardHeader } from './dashboard/DashboardHeader';
import {
  OverviewPanel,
  MarketplacePanel,
  PurchasesPanel,
  LicensesPanel,
  SettingsPanel,
  DocsPanel
} from './dashboard/panels';

export function ADBAdminDashboard() {
  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <div className="lg:pl-64">
        <DashboardHeader />
        <main className="py-8 px-4 sm:px-6 lg:px-8">
          <Routes>
            <Route path="/" element={<Navigate to="/_adb/admin/overview" replace />} />
            <Route path="overview" element={<OverviewPanel />} />
            <Route path="marketplace" element={<MarketplacePanel />} />
            <Route path="purchases" element={<PurchasesPanel />} />
            <Route path="licenses" element={<LicensesPanel />} />
            <Route path="settings" element={<SettingsPanel />} />
            <Route path="docs" element={<DocsPanel />} />
            <Route path="*" element={<Navigate to="/_adb/admin/overview" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default ADBAdminDashboard;
