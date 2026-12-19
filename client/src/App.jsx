import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import PageShell from './components/PageShell';
import LoginPage from './pages/LoginPage';
import AddLeadPage from './pages/AddLeadPage';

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
              <Route
                path="/"
                element={
                  <PageShell
                    title="Welcome to Lead Management System"
                    description="You are signed in as the authorized operator! Dashboard KPI cards, follow-up previews, and Recharts graphs will be wired here in Phase 14."
                    showHealthCheck
                  />
                }
              />
              <Route
                path="/leads"
                element={
                  <PageShell
                    title="All Leads"
                    description="Searchable, filterable, paginated lead directory will be built in Phase 13."
                  />
                }
              />
              <Route path="/leads/new" element={<AddLeadPage />} />
              <Route
                path="/leads/:id"
                element={
                  <PageShell
                    title="Lead Details & History"
                    description="Full lead profile with append-only interaction timeline will be built in Phase 13."
                  />
                }
              />
              <Route
                path="/leads/:id/edit"
                element={
                  <PageShell
                    title="Edit Lead"
                    description="Lead edit form will be built in Phase 13."
                  />
                }
              />
              <Route
                path="/followups"
                element={
                  <PageShell
                    title="Follow-up Management"
                    description="IST-aware Today, Overdue, and Upcoming queues will be built in Phase 14."
                  />
                }
              />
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

          {/* Unknown URL -> redirect to Dashboard (which redirects to /login if signed out) */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;