import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import toast from 'react-hot-toast';
import axiosInstance from '../api/axiosInstance';
import StatusBadge from '../components/StatusBadge';
import { formatDateIST } from '../utils/dateUtils';

const STATUS_CHART_COLORS = {
  New: '#0284c7',
  Contacted: '#4f46e5',
  Interested: '#d97706',
  'Follow-up Scheduled': '#9333ea',
  Converted: '#059669',
  Lost: '#e11d48',
};

const KpiCard = ({ label, value, subtext, accentClass, to }) => {
  const content = (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:border-slate-300 hover:shadow">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </p>
        <span className={`h-2.5 w-2.5 rounded-full ${accentClass}`} />
      </div>
      <div className="mt-3">
        <p className="text-3xl font-bold text-slate-900">{value}</p>
        {subtext && <p className="mt-1 text-xs text-slate-500">{subtext}</p>}
      </div>
    </div>
  );

  return to ? <Link to={to}>{content}</Link> : content;
};

const PreviewListCard = ({
  title,
  badgeText,
  badgeClass,
  items,
  emptyMessage,
  viewAllTo,
  dateField = 'nextFollowUpDate',
  isOverdue = false,
}) => (
  <div className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}
        >
          {badgeText}
        </span>
      </div>
      <Link
        to={viewAllTo}
        className="text-xs font-semibold text-blue-600 hover:text-blue-800"
      >
        View All →
      </Link>
    </div>

    {items.length === 0 ? (
      <div className="flex flex-1 items-center justify-center px-5 py-10 text-center text-xs text-slate-500">
        {emptyMessage}
      </div>
    ) : (
      <ul className="divide-y divide-slate-100">
        {items.map((lead) => (
          <li
            key={lead._id}
            className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50"
          >
            <div className="min-w-0">
              <Link
                to={`/leads/${lead._id}`}
                className="block truncate text-sm font-semibold text-slate-900 hover:text-blue-600"
              >
                {lead.fullName}
              </Link>
              <p className="truncate text-xs text-slate-500">
                {lead.leadId} • {lead.mobile} • {lead.course}
              </p>
            </div>

            <div className="shrink-0 text-right">
              <StatusBadge status={lead.status} />
              <p
                className={`mt-1 text-[11px] font-semibold ${
                  isOverdue ? 'text-rose-600' : 'text-slate-500'
                }`}
              >
                {formatDateIST(lead[dateField])}
              </p>
            </div>
          </li>
        ))}
      </ul>
    )}
  </div>
);

const DashboardPage = () => {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');

    try {
      const res = await axiosInstance.get('/dashboard', {
        params: { limit: 5 },
      });
      setDashboard(res.data?.data || null);
    } catch (err) {
      const msg =
        err.response?.data?.message || 'Failed to load dashboard metrics.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard(false);
  }, [fetchDashboard]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-20">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
        <p className="mt-3 text-sm text-slate-500">Loading dashboard overview...</p>
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
        <p className="text-sm font-semibold text-rose-700">
          {error || 'Dashboard data could not be loaded.'}
        </p>
        <button
          type="button"
          onClick={() => fetchDashboard(false)}
          className="mt-4 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
        >
          Retry
        </button>
      </div>
    );
  }

  const {
    todayDateIST,
    cards,
    statusOverview,
    recentLeads,
    overdueFollowUps,
    todayFollowUps,
    upcomingFollowUps,
  } = dashboard;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Operations Dashboard
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Live overview for{' '}
            <span className="font-semibold text-slate-700">
              {formatDateIST(todayDateIST)}
            </span>{' '}
            (IST)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => fetchDashboard(true)}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            {refreshing ? 'Refreshing...' : '↻ Refresh'}
          </button>
          <Link
            to="/followups"
            className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100"
          >
            Open Follow-up Queue
          </Link>
          <Link
            to="/leads/new"
            className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
          >
            + Add New Lead
          </Link>
        </div>
      </div>

      {/* Urgent Overdue Alert Banner (shown only if overdue follow-ups exist) */}
      {cards.overdueFollowUps > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-rose-800">
              {cards.overdueFollowUps} Overdue{' '}
              {cards.overdueFollowUps === 1 ? 'Follow-up' : 'Follow-ups'}{' '}
              Attention Required
            </p>
            <p className="mt-0.5 text-xs text-rose-700">
              These leads have scheduled follow-up dates earlier than today (IST).
            </p>
          </div>
          <Link
            to="/followups?tab=overdue"
            className="inline-flex shrink-0 items-center justify-center rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            Review Overdue Now
          </Link>
        </div>
      )}

      {/* KPI Summary Cards Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Leads"
          value={cards.totalLeads}
          subtext={`${cards.newLeads} New • ${cards.interestedLeads} Interested`}
          accentClass="bg-slate-700"
          to="/leads"
        />
        <KpiCard
          label="Today's Follow-ups"
          value={cards.todaysFollowUps}
          subtext={`${cards.overdueFollowUps} Overdue • ${cards.upcomingFollowUps} Upcoming`}
          accentClass="bg-blue-600"
          to="/followups?tab=today"
        />
        <KpiCard
          label="Pending Follow-ups"
          value={cards.followUpsPending}
          subtext="All active leads with scheduled calls"
          accentClass="bg-purple-600"
          to="/followups"
        />
        <KpiCard
          label="Converted Leads"
          value={cards.convertedLeads}
          subtext={`${cards.conversionRate}% conversion • ${cards.lostLeads} Lost`}
          accentClass="bg-emerald-600"
          to="/leads"
        />
      </div>

      {/* Pipeline Status Chart + Quick Stage Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Lead Status Overview
              </h3>
              <p className="text-xs text-slate-500">
                Distribution of leads across all 6 workflow stages
              </p>
            </div>
            <Link
              to="/reports"
              className="text-xs font-semibold text-blue-600 hover:text-blue-800"
            >
              Detailed Reports →
            </Link>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={statusOverview}
                margin={{ top: 10, right: 16, left: -12, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="status"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  height={52}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: '#475569' }}
                />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{
                    borderRadius: '10px',
                    borderColor: '#e2e8f0',
                    fontSize: '13px',
                  }}
                />
                <Bar dataKey="count" name="Leads" radius={[6, 6, 0, 0]} maxBarSize={48}>
                  {statusOverview.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={STATUS_CHART_COLORS[entry.status] || '#2563eb'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Stage Breakdown List */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-4">
          <h3 className="text-base font-bold text-slate-900">
            Pipeline Breakdown
          </h3>
          <p className="text-xs text-slate-500">
            Share of total leads per stage
          </p>

          <div className="mt-5 space-y-3.5">
            {statusOverview.map((item) => {
              const pct =
                cards.totalLeads > 0
                  ? Math.round((item.count / cards.totalLeads) * 100)
                  : 0;
              return (
                <div key={item.status}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {item.status}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {item.count}{' '}
                      <span className="font-normal text-slate-400">
                        ({pct}%)
                      </span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor:
                          STATUS_CHART_COLORS[item.status] || '#2563eb',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Preview Panels (Overdue, Today, Upcoming, Recently Added) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <PreviewListCard
          title="Overdue Follow-ups"
          badgeText={cards.overdueFollowUps}
          badgeClass="bg-rose-100 text-rose-700"
          items={overdueFollowUps}
          emptyMessage="Great job — zero overdue follow-ups right now."
          viewAllTo="/followups?tab=overdue"
          dateField="nextFollowUpDate"
          isOverdue
        />

        <PreviewListCard
          title="Today's Follow-ups"
          badgeText={cards.todaysFollowUps}
          badgeClass="bg-blue-100 text-blue-700"
          items={todayFollowUps}
          emptyMessage="No calls scheduled for today (IST)."
          viewAllTo="/followups?tab=today"
          dateField="nextFollowUpDate"
        />

        <PreviewListCard
          title="Upcoming Follow-ups"
          badgeText={cards.upcomingFollowUps}
          badgeClass="bg-emerald-100 text-emerald-700"
          items={upcomingFollowUps}
          emptyMessage="No upcoming follow-ups scheduled yet."
          viewAllTo="/followups?tab=upcoming"
          dateField="nextFollowUpDate"
        />

        <PreviewListCard
          title="Recently Added Leads"
          badgeText={`Latest ${recentLeads.length}`}
          badgeClass="bg-slate-100 text-slate-700"
          items={recentLeads}
          emptyMessage="No leads in the system yet. Click + Add New Lead to start."
          viewAllTo="/leads"
          dateField="createdAt"
        />
      </div>
    </div>
  );
};

export default DashboardPage;