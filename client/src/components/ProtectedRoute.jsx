import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = () => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  // Wait while AuthContext verifies the saved token on page refresh
  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
        <p className="mt-3 text-sm font-medium text-slate-600">
          Verifying operator session...
        </p>
      </div>
    );
  }

  // Not logged in -> send to /login and remember which page they tried to open
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Logged in -> render the protected nested route (Layout + Page)
  return <Outlet />;
};

export default ProtectedRoute;