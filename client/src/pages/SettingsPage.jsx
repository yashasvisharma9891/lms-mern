import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import axiosInstance from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import { formatDateTimeIST } from '../utils/dateUtils';

const SettingsPage = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(user);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Fetch fresh /auth/me details so createdAt timestamp is always populated
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await axiosInstance.get('/auth/me');
        if (res.data?.data?.user) {
          setProfile(res.data.data.user);
        }
      } catch {
        // Keep cached user from AuthContext if offline/failed
      }
    };

    fetchProfile();
  }, []);

  const validatePasswordForm = () => {
    const errors = {};

    if (!currentPassword) {
      errors.currentPassword = 'Current password is required.';
    }

    if (!newPassword) {
      errors.newPassword = 'New password is required.';
    } else if (newPassword.length < 6) {
      errors.newPassword = 'New password must be at least 6 characters long.';
    } else if (currentPassword && newPassword === currentPassword) {
      errors.newPassword =
        'New password must be different from your current password.';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password.';
    } else if (confirmPassword !== newPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    if (!validatePasswordForm()) return;

    setSubmitting(true);
    try {
      const res = await axiosInstance.put('/auth/change-password', {
        currentPassword,
        newPassword,
      });

      toast.success(
        res.data?.message || 'Password updated successfully.'
      );
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFieldErrors({});
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        'Could not update password. Please verify your current password.';
      setServerError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Account Settings</h2>
        <p className="mt-1 text-sm text-slate-500">
          View your authorized operator profile and keep your login credentials secure.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Operator Profile Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-base font-bold text-white">
              {(profile?.name || 'OP').slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-slate-900">
                {profile?.name || 'LMS Operator'}
              </h3>
              <p className="truncate text-xs text-slate-500">
                @{profile?.username || 'admin'}
              </p>
            </div>
          </div>

          <dl className="mt-6 divide-y divide-slate-100 text-sm">
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-slate-500">Access Level</dt>
              <dd className="font-semibold text-blue-700">Single Operator</dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-slate-500">Public Sign-Up</dt>
              <dd className="font-medium text-slate-700">Disabled</dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-slate-500">Account Created</dt>
              <dd className="text-right text-xs font-medium text-slate-700">
                {profile?.createdAt
                  ? `${formatDateTimeIST(profile.createdAt)} IST`
                  : '—'}
              </dd>
            </div>
          </dl>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100"
            >
              Sign Out of This Session
            </button>
          </div>
        </div>

        {/* Change Password Form */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
          <h3 className="text-base font-bold text-slate-900">
            Change Password
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Choose a strong password with at least 6 characters. Your password is stored securely using bcrypt hashing.
          </p>

          {serverError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
            >
              {serverError}
            </div>
          )}

          <form
            onSubmit={handlePasswordSubmit}
            className="mt-5 space-y-4"
            noValidate
          >
            {/* Current Password */}
            <div>
              <label
                htmlFor="currentPassword"
                className="block text-sm font-medium text-slate-700"
              >
                Current Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative mt-1.5">
                <input
                  id="currentPassword"
                  type={showCurrent ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (fieldErrors.currentPassword) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        currentPassword: '',
                      }));
                    }
                  }}
                  placeholder="Enter current password"
                  className={`block w-full rounded-lg border py-2.5 pl-3.5 pr-16 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                    fieldErrors.currentPassword
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                      : 'border-slate-300 focus:border-blue-500 focus:ring-blue-100'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  {showCurrent ? 'Hide' : 'Show'}
                </button>
              </div>
              {fieldErrors.currentPassword && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {fieldErrors.currentPassword}
                </p>
              )}
            </div>

            {/* New Password */}
            <div>
              <label
                htmlFor="newPassword"
                className="block text-sm font-medium text-slate-700"
              >
                New Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative mt-1.5">
                <input
                  id="newPassword"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (fieldErrors.newPassword) {
                      setFieldErrors((prev) => ({ ...prev, newPassword: '' }));
                    }
                  }}
                  placeholder="Minimum 6 characters"
                  className={`block w-full rounded-lg border py-2.5 pl-3.5 pr-16 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                    fieldErrors.newPassword
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                      : 'border-slate-300 focus:border-blue-500 focus:ring-blue-100'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowNew((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  {showNew ? 'Hide' : 'Show'}
                </button>
              </div>
              {fieldErrors.newPassword && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {fieldErrors.newPassword}
                </p>
              )}
            </div>

            {/* Confirm New Password */}
            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-sm font-medium text-slate-700"
              >
                Confirm New Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative mt-1.5">
                <input
                  id="confirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (fieldErrors.confirmPassword) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        confirmPassword: '',
                      }));
                    }
                  }}
                  placeholder="Re-enter new password"
                  className={`block w-full rounded-lg border py-2.5 pl-3.5 pr-16 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                    fieldErrors.confirmPassword
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                      : 'border-slate-300 focus:border-blue-500 focus:ring-blue-100'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  {showConfirm ? 'Hide' : 'Show'}
                </button>
              </div>
              {fieldErrors.confirmPassword && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {fieldErrors.confirmPassword}
                </p>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:px-6"
              >
                {submitting ? 'Updating Password...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;