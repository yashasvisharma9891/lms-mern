import { useCallback, useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import toast from 'react-hot-toast';
import axiosInstance from '../api/axiosInstance';
import { LEAD_SOURCES, LEAD_STATUSES } from '../utils/constants';
import { formatDateIST } from '../utils/dateUtils';
import {
  extractFilenameFromHeader,
  triggerBlobDownload,
  parseBlobErrorMessage,
} from '../utils/downloadHelper';

const PERIOD_OPTIONS = [
  { value: 'all', label: 'All Time' },
  { value: 'daily', label: 'Today (Daily)' },
  { value: 'weekly', label: 'Last 7 Days' },
  { value: 'monthly', label: 'This Month' },
];

const INITIAL_FILTERS = {
  period: 'all',
  from: '',
  to: '',
  status: '',
  source: '',
  course: '',
};

const SummaryMetricCard = ({ label, value, subtext, accentClass }) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
    <div className="flex items-center justify-between gap-2">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <span className={`h-2.5 w-2.5 rounded-full ${accentClass}`} />
    </div>
    <p className="mt-2.5 text-2xl font-bold text-slate-900 sm:text-3xl">
      {value}
    </p>
    {subtext && <p className="mt-1 text-xs text-slate-500">{subtext}</p>}
  </div>
);

const ReportsPage = () => {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [debouncedCourse, setDebouncedCourse] = useState('');
  const [trendMode, setTrendMode] = useState('daily'); // 'daily' | 'monthly'

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exportingType, setExportingType] = useState(''); // '' | 'csv' | 'excel'

  // Debounce free-text course filter
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedCourse(filters.course.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [filters.course]);

  // Shared query params builder so Analytics, CSV, and Excel always match 100%
  const buildQueryParams = useCallback(() => {
    const params = {};

    if (filters.from || filters.to) {
      if (filters.from) params.from = filters.from;
      if (filters.to) params.to = filters.to;
    } else {
      params.period = filters.period;
    }

    if (filters.status) params.status = filters.status;
    if (filters.source) params.source = filters.source;
    if (debouncedCourse) params.course = debouncedCourse;

    return params;
  }, [
    filters.period,
    filters.from,
    filters.to,
    filters.status,
    filters.source,
    debouncedCourse,
  ]);

  const fetchReport = useCallback(async () => {
    if (filters.from && filters.to && filters.from > filters.to) {
      setError('"From" date cannot be later than "To" date.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await axiosInstance.get('/reports', {
        params: buildQueryParams(),
      });
      setReport(res.data?.data || null);
    } catch (err) {
      const msg =
        err.response?.data?.message || 'Failed to generate analytics report.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [buildQueryParams, filters.from, filters.to]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handlePeriodClick = (periodValue) => {
    setFilters((prev) => ({
      ...prev,
      period: periodValue,
      from: '',
      to: '',
    }));
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setDebouncedCourse('');
  };

  // Secure JWT-authenticated download for CSV or Excel (.xlsx)
  const handleExport = async (type) => {
    if (filters.from && filters.to && filters.from > filters.to) {
      toast.error('"From" date cannot be later than "To" date.');
      return;
    }

    setExportingType(type);
    const isExcel = type === 'excel';
    const endpoint = isExcel ? '/reports/export/excel' : '/reports/export/csv';
    const fallbackName = isExcel
      ? 'LMS-Leads-Report.xlsx'
      : 'LMS-Leads-Report.csv';
    const mimeType = isExcel
      ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      : 'text/csv;charset=utf-8;';

    try {
      const res = await axiosInstance.get(endpoint, {
        params: buildQueryParams(),
        responseType: 'blob',
      });

      const disposition = res.headers['content-disposition'];
      const filename = extractFilenameFromHeader(disposition, fallbackName);

      triggerBlobDownload(res.data, mimeType, filename);
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      const msg = await parseBlobErrorMessage(
        err,
        `Could not export ${type.toUpperCase()} report.`
      );
      toast.error(msg);
    } finally {
      setExportingType('');
    }
  };

  const isCustomRange = Boolean(filters.from || filters.to);
  const hasActiveFilters = Boolean(
    filters.period !== 'all' ||
      filters.from ||
      filters.to ||
      filters.status ||
      filters.source ||
      filters.course
  );

  const summary = report?.summary || {
    totalLeads: 0,
    convertedLeads: 0,
    lostLeads: 0,
    activeLeads: 0,
    pendingFollowUps: 0,
    conversionPercentage: 0,
  };

  const trendData =
    trendMode === 'monthly'
      ? (report?.leadsPerMonth || []).map((item) => ({
          label: item.month,
          total: item.total,
          converted: item.converted,
        }))
      : (report?.leadsPerDay || []).map((item) => ({
          label: item.date,
          total: item.total,
          converted: item.converted,
        }));

  const sourceWise = report?.sourceWise || [];
  const courseWise = report?.courseWise || [];

  return (
    <div className="space-y-6">
      {/* Header + Export Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Reports & Analytics
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            IST-accurate conversion metrics, source ROI, course demand, and spreadsheet exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={Boolean(exportingType) || loading}
            onClick={() => handleExport('csv')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
          >
            {exportingType === 'csv' ? 'Exporting CSV...' : '↓ Export CSV'}
          </button>

          <button
            type="button"
            disabled={Boolean(exportingType) || loading}
            onClick={() => handleExport('excel')}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
          >
            {exportingType === 'excel'
              ? 'Generating Excel...'
              : '↓ Export Excel (.xlsx)'}
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        {/* Quick Period Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {PERIOD_OPTIONS.map((opt) => {
              const active = !isCustomRange && filters.period === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handlePeriodClick(opt.value)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
            {isCustomRange && (
              <span className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">
                Custom IST Range Active
              </span>
            )}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-semibold text-blue-600 hover:text-blue-800"
            >
              Reset Filters
            </button>
          )}
        </div>

        {/* Detailed Filter Inputs */}
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              From Date (IST)
            </label>
            <input
              type="date"
              name="from"
              value={filters.from}
              onChange={handleFilterChange}
              className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              To Date (IST)
            </label>
            <input
              type="date"
              name="to"
              value={filters.to}
              onChange={handleFilterChange}
              className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Status
            </label>
            <select
              name="status"
              value={filters.status}
              onChange={handleFilterChange}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              <option value="">All Statuses</option>
              {LEAD_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Source
            </label>
            <select
              name="source"
              value={filters.source}
              onChange={handleFilterChange}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              <option value="">All Sources</option>
              {LEAD_SOURCES.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Course / Service
            </label>
            <input
              type="text"
              name="course"
              value={filters.course}
              onChange={handleFilterChange}
              placeholder="Filter by course..."
              className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        {/* Active Range Summary Pill */}
        {report?.filterApplied && (
          <p className="mt-3 text-xs text-slate-500">
            Showing report for{' '}
            <strong className="uppercase text-slate-700">
              {report.filterApplied.period}
            </strong>
            {report.filterApplied.fromDateIST || report.filterApplied.toDateIST
              ? ` (${formatDateIST(report.filterApplied.fromDateIST)} to ${formatDateIST(
                  report.filterApplied.toDateIST
                )})`
              : ' (entire history)'}
            . Export buttons will download this exact filtered dataset.
          </p>
        )}
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700"
        >
          {error}
        </div>
      )}

      {/* Loading State */}
      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-20">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
          <p className="mt-3 text-sm text-slate-500">
            Computing analytics aggregations...
          </p>
        </div>
      ) : (
        <>
          {/* KPI Cards Row */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <SummaryMetricCard
              label="Total Leads"
              value={summary.totalLeads}
              subtext="Matching current filters"
              accentClass="bg-slate-700"
            />
            <SummaryMetricCard
              label="Conversion Rate"
              value={`${summary.conversionPercentage}%`}
              subtext={`${summary.convertedLeads} of ${summary.totalLeads} leads`}
              accentClass="bg-emerald-600"
            />
            <SummaryMetricCard
              label="Active Leads"
              value={summary.activeLeads}
              subtext="In progress (open pipeline)"
              accentClass="bg-blue-600"
            />
            <SummaryMetricCard
              label="Pending Follow-ups"
              value={summary.pendingFollowUps}
              subtext="Active leads with dates set"
              accentClass="bg-purple-600"
            />
            <SummaryMetricCard
              label="Lost Leads"
              value={summary.lostLeads}
              subtext="Closed without enrollment"
              accentClass="bg-rose-600"
            />
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Trend Chart (Daily / Monthly) */}
            <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Lead Acquisition Trend
                  </h3>
                  <p className="text-xs text-slate-500">
                    Total vs Converted leads grouped in IST
                  </p>
                </div>

                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setTrendMode('daily')}
                    className={`rounded-md px-2.5 py-1 transition-colors ${
                      trendMode === 'daily'
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Daily
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrendMode('monthly')}
                    className={`rounded-md px-2.5 py-1 transition-colors ${
                      trendMode === 'monthly'
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Monthly
                  </button>
                </div>
              </div>

              {trendData.length === 0 ? (
                <div className="flex h-64 items-center justify-center text-xs text-slate-500">
                  No trend data available for the selected filters.
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <AreaChart
                      data={trendData}
                      margin={{ top: 10, right: 16, left: -16, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: '#475569' }}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: '#475569' }}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '10px',
                          borderColor: '#e2e8f0',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Area
                        type="monotone"
                        dataKey="total"
                        name="Total Leads"
                        stroke="#2563eb"
                        fill="#dbeafe"
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="converted"
                        name="Converted"
                        stroke="#059669"
                        fill="#d1fae5"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Source Performance Chart */}
            <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6">
              <div className="mb-4">
                <h3 className="text-base font-bold text-slate-900">
                  Lead Source Performance
                </h3>
                <p className="text-xs text-slate-500">
                  Total enquiries vs conversions per acquisition channel
                </p>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={sourceWise}
                    margin={{ top: 10, right: 16, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="source"
                      tick={{ fontSize: 11, fill: '#475569' }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#475569' }}
                    />
                    <Tooltip
                      cursor={{ fill: '#f8fafc' }}
                      contentStyle={{
                        borderRadius: '10px',
                        borderColor: '#e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar
                      dataKey="total"
                      name="Total Leads"
                      fill="#3b82f6"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="converted"
                      name="Converted"
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Detailed Breakdown Tables */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Source-Wise Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-4">
                <h3 className="text-base font-bold text-slate-900">
                  Source-Wise Breakdown
                </h3>
                <p className="text-xs text-slate-500">
                  Conversion rate across all 6 marketing sources
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Source</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3 text-right">Converted</th>
                      <th className="px-4 py-3 text-right">Lost</th>
                      <th className="px-4 py-3 text-right">Conv. %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sourceWise.map((row) => (
                      <tr key={row.source} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-semibold text-slate-800">
                          {row.source}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-700">
                          {row.total}
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-emerald-700">
                          {row.converted}
                        </td>
                        <td className="px-4 py-3 text-right text-rose-600">
                          {row.lost}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900">
                          {row.conversionPercentage}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Course-Wise Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-4">
                <h3 className="text-base font-bold text-slate-900">
                  Course / Service-Wise Breakdown
                </h3>
                <p className="text-xs text-slate-500">
                  Most requested courses ranked by total enquiries
                </p>
              </div>

              {courseWise.length === 0 ? (
                <div className="px-5 py-12 text-center text-xs text-slate-500">
                  No course data available for the current filters.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Course / Service</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th className="px-4 py-3 text-right">Converted</th>
                        <th className="px-4 py-3 text-right">Lost</th>
                        <th className="px-4 py-3 text-right">Conv. %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {courseWise.map((row) => (
                        <tr key={row.course} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-semibold text-slate-800">
                            {row.course}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-700">
                            {row.total}
                          </td>
                          <td className="px-4 py-3 text-right font-medium text-emerald-700">
                            {row.converted}
                          </td>
                          <td className="px-4 py-3 text-right text-rose-600">
                            {row.lost}
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-slate-900">
                            {row.conversionPercentage}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default ReportsPage;