import { useEffect, useState } from 'react';
import axiosInstance from '../api/axiosInstance';

const PageShell = ({ title, description, showHealthCheck = false }) => {
  const [health, setHealth] = useState({
    loading: showHealthCheck,
    ok: false,
    message: '',
  });

  useEffect(() => {
    if (!showHealthCheck) return;

    const checkBackend = async () => {
      try {
        const res = await axiosInstance.get('/health');
        setHealth({
          loading: false,
          ok: true,
          message: res.data?.message || 'Backend API connected.',
        });
      } catch (err) {
        setHealth({
          loading: false,
          ok: false,
          message:
            err.response?.data?.message ||
            'Cannot reach backend on http://localhost:5000. Make sure server npm run dev is running.',
        });
      }
    };

    checkBackend();
  }, [showHealthCheck]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">{title}</h2>
        <p className="mt-2 text-sm text-slate-600">{description}</p>

        {showHealthCheck && (
          <div className="mt-5 rounded-lg border p-4 text-sm">
            <p className="font-semibold text-slate-800">
              Backend API Connection Status:
            </p>
            {health.loading ? (
              <p className="mt-1 text-slate-500">Checking http://localhost:5000/api/health...</p>
            ) : health.ok ? (
              <p className="mt-1 font-medium text-emerald-700">
                Connected — {health.message}
              </p>
            ) : (
              <p className="mt-1 font-medium text-rose-700">
                Disconnected — {health.message}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default PageShell;