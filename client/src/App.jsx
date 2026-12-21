import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import PageShell from './components/PageShell';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AddLeadPage from './pages/AddLeadPage';
import LeadsListPage from './pages/LeadsListPage';
import LeadDetailsPage from './pages/LeadDetailsPage';
import EditLeadPage from './pages/EditLeadPage';
import FollowUpsPage from './pages/FollowUpsPage';

function App() {
  return (
    <AuthProvider>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: {
            fontSize: '14px',
            borderRadius: '10px',
          },
        }}
      />
      <BrowserRouter>
        <Routes>
          {/* Public route: Login only (no register route) */}
          <Route path="/login" element={<LoginPage />} />

          {/* Protected routes: Require valid operator JWT */}
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/leads" element={<LeadsListPage />} />
              <Route path="/leads/new" element={<AddLeadPage />} />
              <Route path="/leads/:id" element={<LeadDetailsPage />} />
              <Route path="/leads/:id/edit" element={<EditLeadPage />} />
              <Route path="/followups" element={<FollowUpsPage />} />
              <Route
                path="/reports"
                element={
                  <PageShell
                    title="Reports & Analytics"
                    description="Daily/Weekly/Monthly analytics charts plus CSV and Excel export buttons will be built in Phase 15."
                  />
                }
              />
              <Route
                path="/settings"
                element={
                  <PageShell
                    title="Account Settings"
                    description="Operator profile and Change Password form will be built in Phase 15."
                  />
                }
              />
            </Route>
          </Route>

          {/* Unknown URL -> redirect to Dashboard */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;