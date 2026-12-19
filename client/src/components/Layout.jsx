import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';

// Maps current URL path to a readable top-bar heading
const getPageTitle = (pathname) => {
  if (pathname === '/') return 'Dashboard';
  if (pathname === '/leads/new') return 'Add New Lead';
  if (pathname === '/leads') return 'All Leads';
  if (pathname.startsWith('/leads/') && pathname.endsWith('/edit')) {
    return 'Edit Lead';
  }
  if (pathname.startsWith('/leads/')) return 'Lead Details';
  if (pathname === '/followups') return 'Follow-up Management';
  if (pathname === '/reports') return 'Reports & Analytics';
  if (pathname === '/settings') return 'Account Settings';
  return 'Lead Management System';
};

const Layout = () => {
  // React State: tracks whether the mobile drawer is open or closed
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const pageTitle = getPageTitle(location.pathname);

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar
          pageTitle={pageTitle}
          onMenuClick={() => setSidebarOpen(true)}
        />

        {/* Child route component renders right here via <Outlet /> */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default Layout;