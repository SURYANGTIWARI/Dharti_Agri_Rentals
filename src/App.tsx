import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { PageLoaderGate } from '@/components/PageLoader'
import { AuthProvider } from '@/store/AuthContext'
import { LandingPage } from '@/pages/LandingPage'
import { FarmerLoginPage } from '@/pages/auth/FarmerLoginPage'
import { AdminLoginPage } from '@/pages/auth/AdminLoginPage'
import { AuthCallbackPage } from '@/pages/auth/AuthCallbackPage'
import { FarmerDashboardPage } from '@/pages/FarmerDashboardPage'
import { FarmerHomePage } from '@/pages/farmer/FarmerHomePage'
import { FarmerMachineryPage } from '@/pages/farmer/FarmerMachineryPage'
import { FarmerBookingsPage } from '@/pages/farmer/FarmerBookingsPage'
import { FarmerPaymentsPage } from '@/pages/farmer/FarmerPaymentsPage'
import { FarmerToolsPage } from '@/pages/farmer/FarmerToolsPage'
import { AdminPortalPage, OwnerOnlyRoute } from '@/pages/AdminPortalPage'
import { AdminHomePage } from '@/pages/admin/AdminHomePage'
import { AdminMachineryPage } from '@/pages/admin/AdminMachineryPage'
import { AdminFarmersPage } from '@/pages/admin/AdminFarmersPage'
import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage'
import { AdminBillsPage } from '@/pages/admin/AdminBillsPage'
import { AdminReportsPage } from '@/pages/admin/AdminReportsPage'
import { OperatorAppPage } from '@/pages/roles/OperatorAppPage'

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <PageLoaderGate>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login/farmer" element={<FarmerLoginPage />} />
            <Route path="/login/admin" element={<AdminLoginPage />} />
            <Route path="/auth/callback" element={<AuthCallbackPage />} />

            {/* Farmer-only routes */}
            <Route path="/farmer" element={<FarmerDashboardPage />}>
              <Route index element={<FarmerHomePage />} />
              <Route path="machinery" element={<FarmerMachineryPage />} />
              <Route path="bookings" element={<FarmerBookingsPage />} />
              <Route path="payments" element={<FarmerPaymentsPage />} />
              <Route path="tools" element={<FarmerToolsPage />} />
            </Route>

            {/* Unified Admin portal (Owner & Staff, RLS enforced on Supabase) */}
            <Route path="/admin" element={<AdminPortalPage />}>
              <Route index element={<AdminHomePage />} />
              <Route path="machinery" element={<AdminMachineryPage />} />
              <Route path="farmers" element={<AdminFarmersPage />} />
              <Route path="overview" element={<OwnerOnlyRoute><AdminOverviewPage /></OwnerOnlyRoute>} />
              <Route path="bills" element={<AdminBillsPage />} />
              <Route path="reports" element={<OwnerOnlyRoute><AdminReportsPage /></OwnerOnlyRoute>} />
            </Route>
            <Route path="/owner" element={<Navigate to="/admin" replace />} />
            <Route path="/staff" element={<Navigate to="/admin" replace />} />

            {/* Operator-only route */}
            <Route path="/operator" element={<OperatorAppPage />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </PageLoaderGate>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
