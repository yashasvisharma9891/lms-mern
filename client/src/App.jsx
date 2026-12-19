import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import PageShell from './components/PageShell';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Login route sits outside the Sidebar/Navbar Layout */}
        <Route
          path="/login"
          element={
            <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
              <div className="w-full max-w-md">
                <PageShell
                  title="Operator Login"
                  description="We will build the full JWT Login form and AuthContext right here in Phase 11."
                />
              </div>
            </div>
          }
        />

        {/* All authenticated operator pages share the responsive Layout */}
        <Route element={<Layout />}>
          <Route
            path="/"
            element={
              <PageShell
                title="Welcome to Lead Management System"
                description="Your responsive React + TailwindCSS layout is ready. Dashboard KPI cards, follow-up previews, and Recharts graphs will be wired here in Phase 14."
                showHealthCheck
              />
            }
          />
          <Route
            path="/leads"
            element={
              <PageShell
                title="All Leads"
                description="Searchable, filterable, paginated lead directory (table on desktop, cards on mobile) will be built in Phase 13."
              />
            }
          />
          <Route
            path="/leads/new"
            element={
              <PageShell
                title="Add New Lead"
                description="Lead entry form with Indian mobile validation, duplicate alerts, and toast notifications will be built in Phase 12."
              />
            }
          />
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
                description="IST-aware Today, Overdue, and Upcoming queues with Reschedule and Complete actions will be built in Phase 14."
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

        {/* Any unknown URL redirects cleanly back to Dashboard */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;