import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';

// Lazy-load authenticated pages so Recharts & feature screens split into separate chunks
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const AddLeadPage = lazy(() => import('./pages/AddLeadPage'));
const LeadsListPage = lazy(() => import('./pages/LeadsListPage'));
const LeadDetailsPage = lazy(() => import('./pages/LeadDetailsPage'));
const EditLeadPage = lazy(() => import('./pages/EditLeadPage'));
const FollowUpsPage = lazy(() => import('./pages/FollowUpsPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

const PageLoader = () => (
  <div className="flex min-h-[50vh] flex-col items-center justify-center">
    <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
    <p className="mt-3 text-sm font-medium text-slate-500">Loading view...</p>
  </div>
);

function App() {
  return (
    <ErrorBoundary>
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
          <Suspense fallback={<PageLoader />}>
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
                  <Route path="/reports" element={<ReportsPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                </Route>
              </Route>

              {/* Unknown URL redirects cleanly to Dashboard */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;