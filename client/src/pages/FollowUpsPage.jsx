import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import axiosInstance from '../api/axiosInstance';
import StatusBadge from '../components/StatusBadge';
import {
  RescheduleModal,
  CompleteFollowUpModal,
} from '../components/FollowUpModals';
import { formatDateIST } from '../utils/dateUtils';

const VALID_TABS = ['overdue', 'today', 'upcoming'];

const FollowUpsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl = searchParams.get('tab');

  const [activeTab, setActiveTab] = useState(
    VALID_TABS.includes(tabFromUrl) ? tabFromUrl : 'today'
  );
  const [data, setData] = useState({
    todayDateIST: '',
    counts: { overdue: 0, today: 0, upcoming: 0, totalPending: 0 },
    overdue: [],
    today: [],
    upcoming: [],
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  // Active modals
  const [rescheduleLead, setRescheduleLead] = useState(null);
  const [completeLead, setCompleteLead] = useState(null);
  const [submittingAction, setSubmittingAction] = useState(false);

  // Sync active tab if user navigates via Dashboard links (?tab=overdue)
  useEffect(() => {
    if (VALID_TABS.includes(tabFromUrl)) {
      setActiveTab(tabFromUrl);
    }
  }, [tabFromUrl]);

  const fetchFollowUps = useCallback(
    async (isManualRefresh = false, autoSelectOverdue = false) => {
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        const res = await axiosInstance.get('/followups');
        const payload = res.data?.data;

        if (payload) {
          setData(payload);
          // If no explicit ?tab= was passed and overdue items exist, highlight them first
          if (
            autoSelectOverdue &&
            !VALID_TABS.includes(tabFromUrl) &&
            payload.counts?.overdue > 0
          ) {
            setActiveTab('overdue');
          }
        }
      } catch (err) {
        const msg =
          err.response?.data?.message || 'Failed to load follow-up queues.';
        setError(msg);
        toast.error(msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [tabFromUrl]
  );

  useEffect(() => {
    fetchFollowUps(false, true);
  }, [fetchFollowUps]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  // PATCH /api/followups/:leadId/reschedule
  const handleRescheduleSubmit = async (leadId, payload) => {
    setSubmittingAction(true);
    try {
      const res = await axiosInstance.patch(
        `/followups/${leadId}/reschedule`,
        payload
      );
      toast.success(
        res.data?.message || 'Follow-up rescheduled successfully.'
      );
      setRescheduleLead(null);
      await fetchFollowUps(true);
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Could not reschedule follow-up.'
      );
    } finally {
      setSubmittingAction(false);
    }
  };

  // POST /api/followups/:leadId/complete
  const handleCompleteSubmit = async (leadId, payload) => {
    setSubmittingAction(true);
    try {
      const res = await axiosInstance.post(
        `/followups/${leadId}/complete`,
        payload
      );
      toast.success(
        res.data?.message || 'Follow-up marked completed and logged.'
      );
      setCompleteLead(null);
      await fetchFollowUps(true);
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Could not complete follow-up.'
      );
    } finally {
      setSubmittingAction(false);
    }
  };

  const tabs = [
    {
      key: 'overdue',
      label: 'Overdue',
      count: data.counts.overdue,
      activeStyle: 'border-rose-600 text-rose-700 bg-rose-50/60',
      badgeStyle: 'bg-rose-100 text-rose-700',
    },
    {
      key: 'today',
      label: "Today's Calls",
      count: data.counts.today,
      activeStyle: 'border-blue-600 text-blue-700 bg-blue-50/60',
      badgeStyle: 'bg-blue-100 text-blue-700',
    },
    {
      key: 'upcoming',
      label: 'Upcoming',
      count: data.counts.upcoming,
      activeStyle: 'border-emerald-600 text-emerald-700 bg-emerald-50/60',
      badgeStyle: 'bg-emerald-100 text-emerald-700',
    },
  ];

  const currentLeads = data[activeTab] || [];

  const emptyMessages = {
    overdue: 'No overdue follow-ups. Everything is up to date!',
    today: 'No follow-ups scheduled for today (IST).',
    upcoming: 'No upcoming follow-ups scheduled for future dates.',
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Follow-up Management
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Active calling queues for{' '}
            <span className="font-semibold text-slate-700">
              {data.todayDateIST ? formatDateIST(data.todayDateIST) : 'Today'}
            </span>{' '}
            (Asia/Kolkata IST) •{' '}
            <span className="font-semibold text-slate-700">
              {data.counts.totalPending}
            </span>{' '}
            total pending
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => fetchFollowUps(true)}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {refreshing ? 'Refreshing...' : '↻ Refresh'}
          </button>
          <Link
            to="/leads/new"
            className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            + Add New Lead
          </Link>
        </div>
      </div>

      {/* Top 3 Quick Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => handleTabChange('overdue')}
          className={`rounded-2xl border p-4 text-left transition-all ${
            activeTab === 'overdue'
              ? 'border-rose-400 bg-rose-50/70 ring-2 ring-rose-100'
              : 'border-slate-200 bg-white hover:border-rose-200'
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
            Overdue
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {data.counts.overdue}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Missed dates before today
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('today')}
          className={`rounded-2xl border p-4 text-left transition-all ${
            activeTab === 'today'
              ? 'border-blue-400 bg-blue-50/70 ring-2 ring-blue-100'
              : 'border-slate-200 bg-white hover:border-blue-200'
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            Today (IST)
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {data.counts.today}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Scheduled for today&apos;s window
          </p>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('upcoming')}
          className={`rounded-2xl border p-4 text-left transition-all ${
            activeTab === 'upcoming'
              ? 'border-emerald-400 bg-emerald-50/70 ring-2 ring-emerald-100'
              : 'border-slate-200 bg-white hover:border-emerald-200'
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Upcoming
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {data.counts.upcoming}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Scheduled for tomorrow & later
          </p>
        </button>
      </div>

      {/* Main Queue Container with Tabs */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Tab Bar */}
        <div className="flex overflow-x-auto border-b border-slate-200">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleTabChange(tab.key)}
                className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-5 py-3.5 text-sm font-semibold transition-colors ${
                  isActive
                    ? tab.activeStyle
                    : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${tab.badgeStyle}`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Error / Loading / Empty / Queue Cards */}
        {error ? (
          <div className="p-8 text-center text-sm font-medium text-rose-700">
            {error}
          </div>
        ) : loading ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
            <p className="mt-3 text-sm text-slate-500">
              Loading follow-up queues...
            </p>
          </div>
        ) : currentLeads.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-semibold text-slate-700">
              {emptyMessages[activeTab]}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Completed or closed leads (Converted / Lost) are removed from pending queues automatically.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {currentLeads.map((lead) => (
              <div
                key={lead._id}
                className="flex flex-col gap-4 p-5 transition-colors hover:bg-slate-50/70 lg:flex-row lg:items-center lg:justify-between"
              >
                {/* Lead Info */}
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/leads/${lead._id}`}
                      className="text-base font-bold text-slate-900 hover:text-blue-600"
                    >
                      {lead.fullName}
                    </Link>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                      {lead.leadId}
                    </span>
                    <StatusBadge status={lead.status} />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span>
                      <strong className="text-slate-800">+91 {lead.mobile}</strong>
                    </span>
                    <span>Course: {lead.course}</span>
                    <span>Source: {lead.source}</span>
                    <span
                      className={`font-semibold ${
                        activeTab === 'overdue'
                          ? 'text-rose-600'
                          : activeTab === 'today'
                          ? 'text-blue-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      Scheduled: {formatDateIST(lead.nextFollowUpDate)}
                    </span>
                  </div>

                  {lead.remarks && (
                    <p className="line-clamp-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-600">Note:</span>{' '}
                      {lead.remarks}
                    </p>
                  )}
                </div>

                {/* Quick Actions */}
                <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                  <a
                    href={`tel:+91${lead.mobile}`}
                    className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                  >
                    Call
                  </a>
                  <a
                    href={`https://wa.me/91${lead.mobile}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => setRescheduleLead(lead)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Reschedule
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompleteLead(lead)}
                    className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
                  >
                    ✓ Mark Completed
                  </button>
                  <Link
                    to={`/leads/${lead._id}`}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    History
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Action Modals */}
      <RescheduleModal
        lead={rescheduleLead}
        submitting={submittingAction}
        onClose={() => setRescheduleLead(null)}
        onSubmit={handleRescheduleSubmit}
      />

      <CompleteFollowUpModal
        lead={completeLead}
        submitting={submittingAction}
        onClose={() => setCompleteLead(null)}
        onSubmit={handleCompleteSubmit}
      />
    </div>
  );
};

export default FollowUpsPage;