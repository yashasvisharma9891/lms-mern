import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import axiosInstance from '../api/axiosInstance';
import StatusBadge from '../components/StatusBadge';
import ConfirmModal from '../components/ConfirmModal';
import { LEAD_SOURCES, LEAD_STATUSES } from '../utils/constants';
import { formatDateIST, isFollowUpOverdueIST } from '../utils/dateUtils';

const INITIAL_FILTERS = {
  search: '',
  status: '',
  source: '',
  course: '',
  dateAdded: '',
  followUpDate: '',
  sortBy: 'createdAt',
  sortOrder: 'desc',
};

const LeadsListPage = () => {
  const [leads, setLeads] = useState([]);
  const [pagination, setPagination] = useState({
    totalRecords: 0,
    currentPage: 1,
    limit: 10,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [debouncedCourse, setDebouncedCourse] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Quick inline status update tracking
  const [updatingStatusId, setUpdatingStatusId] = useState(null);

  // Delete confirmation modal state
  const [leadToDelete, setLeadToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Debounce free-text inputs (search & course) by 350ms to prevent excessive API calls
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search.trim());
      setDebouncedCourse(filters.course.trim());
      setPage(1);
    }, 350);

    return () => clearTimeout(timer);
  }, [filters.search, filters.course]);

  // Fetch filtered, sorted, paginated leads from GET /api/leads
  const fetchLeads = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const params = {
        page,
        limit,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
      };

      if (debouncedSearch) params.search = debouncedSearch;
      if (debouncedCourse) params.course = debouncedCourse;
      if (filters.status) params.status = filters.status;
      if (filters.source) params.source = filters.source;
      if (filters.dateAdded) params.dateAdded = filters.dateAdded;
      if (filters.followUpDate) params.followUpDate = filters.followUpDate;

      const res = await axiosInstance.get('/leads', { params });
      const data = res.data?.data;

      setLeads(data?.leads || []);
      if (data?.pagination) {
        setPagination(data.pagination);
      }
    } catch (err) {
      const message =
        err.response?.data?.message || 'Failed to load leads. Please try again.';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [
    page,
    limit,
    debouncedSearch,
    debouncedCourse,
    filters.status,
    filters.source,
    filters.dateAdded,
    filters.followUpDate,
    filters.sortBy,
    filters.sortOrder,
  ]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
    // Immediate filters reset page to 1 right away
    if (name !== 'search' && name !== 'course') {
      setPage(1);
    }
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setDebouncedSearch('');
    setDebouncedCourse('');
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    filters.search ||
      filters.status ||
      filters.source ||
      filters.course ||
      filters.dateAdded ||
      filters.followUpDate
  );

  // Quick status update right from the list (PATCH /api/leads/:id/status)
  const handleQuickStatusChange = async (lead, newStatus) => {
    if (lead.status === newStatus) return;

    setUpdatingStatusId(lead._id);
    try {
      const res = await axiosInstance.patch(`/leads/${lead._id}/status`, {
        status: newStatus,
      });
      const updatedLead = res.data?.data?.lead;

      if (updatedLead) {
        setLeads((prev) =>
          prev.map((item) => (item._id === lead._id ? updatedLead : item))
        );
      }
      toast.success(
        res.data?.message || `${lead.leadId} updated to "${newStatus}".`
      );
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Could not update lead status.'
      );
    } finally {
      setUpdatingStatusId(null);
    }
  };

  // Confirmed cascade delete (DELETE /api/leads/:id)
  const handleConfirmDelete = async () => {
    if (!leadToDelete) return;

    setDeleting(true);
    try {
      const res = await axiosInstance.delete(`/leads/${leadToDelete._id}`);
      toast.success(
        res.data?.message || `Lead ${leadToDelete.leadId} deleted.`
      );
      setLeadToDelete(null);

      // If deleting the last item on a page > 1, step back one page cleanly
      if (leads.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        fetchLeads();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete lead.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">All Leads</h2>
          <p className="mt-1 text-sm text-slate-500">
            Showing{' '}
            <span className="font-semibold text-slate-700">
              {pagination.totalRecords}
            </span>{' '}
            matching {pagination.totalRecords === 1 ? 'lead' : 'leads'}
          </p>
        </div>

        <Link
          to="/leads/new"
          className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
        >
          + Add New Lead
        </Link>
      </div>

      {/* Search & Filters Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        {/* Primary Row: Search + Status + Source + Filter Toggle */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label htmlFor="search" className="sr-only">
              Search leads
            </label>
            <input
              id="search"
              name="search"
              type="text"
              value={filters.search}
              onChange={handleFilterChange}
              placeholder="Search by Lead ID, name, mobile, email, course..."
              className="block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="md:col-span-3">
            <select
              name="status"
              value={filters.status}
              onChange={handleFilterChange}
              aria-label="Filter by status"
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

          <div className="md:col-span-2">
            <select
              name="source"
              value={filters.source}
              onChange={handleFilterChange}
              aria-label="Filter by source"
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

          <div className="flex items-center gap-2 md:col-span-2">
            <button
              type="button"
              onClick={() => setShowAdvancedFilters((prev) => !prev)}
              className={`w-full rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                showAdvancedFilters
                  ? 'border-blue-300 bg-blue-50 text-blue-700'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {showAdvancedFilters ? 'Less Filters' : 'More Filters'}
            </button>
          </div>
        </div>

        {/* Collapsible Advanced Filters Row */}
        {showAdvancedFilters && (
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Course / Service
              </label>
              <input
                name="course"
                type="text"
                value={filters.course}
                onChange={handleFilterChange}
                placeholder="e.g., MERN, Python"
                className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Date Added (IST)
              </label>
              <input
                name="dateAdded"
                type="date"
                value={filters.dateAdded}
                onChange={handleFilterChange}
                className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Follow-up Date (IST)
              </label>
              <input
                name="followUpDate"
                type="date"
                value={filters.followUpDate}
                onChange={handleFilterChange}
                className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Sort By
              </label>
              <select
                name="sortBy"
                value={filters.sortBy}
                onChange={handleFilterChange}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              >
                <option value="createdAt">Date Added</option>
                <option value="nextFollowUpDate">Follow-up Date</option>
                <option value="fullName">Full Name</option>
                <option value="leadId">Lead ID</option>
                <option value="status">Status</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Order
              </label>
              <select
                name="sortOrder"
                value={filters.sortOrder}
                onChange={handleFilterChange}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              >
                <option value="desc">Newest / Z → A</option>
                <option value="asc">Oldest / A → Z</option>
              </select>
            </div>
          </div>
        )}

        {/* Active Filter Reset Bar */}
        {hasActiveFilters && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span>Filters active</span>
            <button
              type="button"
              onClick={handleResetFilters}
              className="font-semibold text-blue-600 hover:text-blue-800"
            >
              Reset All Filters
            </button>
          </div>
        )}
      </div>

      {/* Error State */}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Loading State */}
      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-16">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
          <p className="mt-3 text-sm text-slate-500">Loading leads...</p>
        </div>
      ) : leads.length === 0 ? (
        /* Empty State */
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
          <p className="text-base font-semibold text-slate-800">
            {hasActiveFilters
              ? 'No leads match your current filters.'
              : 'No leads added yet.'}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {hasActiveFilters
              ? 'Try clearing a filter or broadening your search term.'
              : 'Start by creating your first enquiry record.'}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Clear Filters
              </button>
            ) : (
              <Link
                to="/leads/new"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                + Add First Lead
              </Link>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* DESKTOP VIEW: Clean Data Table (hidden below md) */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">Lead</th>
                    <th className="px-4 py-3.5">Contact</th>
                    <th className="px-4 py-3.5">Course & Source</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Next Follow-up</th>
                    <th className="px-4 py-3.5">Added</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {leads.map((lead) => {
                    const overdue = isFollowUpOverdueIST(
                      lead.nextFollowUpDate,
                      lead.status
                    );
                    return (
                      <tr
                        key={lead._id}
                        className="transition-colors hover:bg-slate-50/80"
                      >
                        <td className="px-4 py-3.5">
                          <Link
                            to={`/leads/${lead._id}`}
                            className="font-semibold text-slate-900 hover:text-blue-600"
                          >
                            {lead.fullName}
                          </Link>
                          <p className="text-xs font-medium text-slate-500">
                            {lead.leadId}
                          </p>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="font-medium text-slate-800">
                            {lead.mobile}
                          </p>
                          {lead.email && (
                            <p className="max-w-[180px] truncate text-xs text-slate-500">
                              {lead.email}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="font-medium text-slate-800">
                            {lead.course}
                          </p>
                          <p className="text-xs text-slate-500">{lead.source}</p>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="space-y-1.5">
                            <StatusBadge status={lead.status} />
                            <select
                              aria-label={`Change status for ${lead.fullName}`}
                              value={lead.status}
                              disabled={updatingStatusId === lead._id}
                              onChange={(e) =>
                                handleQuickStatusChange(lead, e.target.value)
                              }
                              className="block rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 focus:border-blue-500 focus:outline-none disabled:opacity-50"
                            >
                              {LEAD_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {lead.nextFollowUpDate ? (
                            <span
                              className={`text-xs font-semibold ${
                                overdue ? 'text-rose-600' : 'text-slate-700'
                              }`}
                            >
                              {formatDateIST(lead.nextFollowUpDate)}
                              {overdue && (
                                <span className="ml-1.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rose-700">
                                  Overdue
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-500">
                          {formatDateIST(lead.createdAt)}
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Link
                              to={`/leads/${lead._id}`}
                              className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:border-blue-200 hover:bg-blue-50"
                            >
                              View
                            </Link>
                            <Link
                              to={`/leads/${lead._id}/edit`}
                              className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              Edit
                            </Link>
                            <button
                              type="button"
                              onClick={() => setLeadToDelete(lead)}
                              className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:border-rose-200 hover:bg-rose-50"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* MOBILE VIEW: Stacked Lead Cards (visible below md) */}
          <div className="space-y-3 md:hidden">
            {leads.map((lead) => {
              const overdue = isFollowUpOverdueIST(
                lead.nextFollowUpDate,
                lead.status
              );
              return (
                <div
                  key={lead._id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        to={`/leads/${lead._id}`}
                        className="text-base font-bold text-slate-900 hover:text-blue-600"
                      >
                        {lead.fullName}
                      </Link>
                      <p className="text-xs font-medium text-slate-500">
                        {lead.leadId} • {lead.mobile}
                      </p>
                    </div>
                    <StatusBadge status={lead.status} />
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600">
                    <div>
                      <span className="text-slate-400">Course:</span>{' '}
                      <span className="font-medium text-slate-800">
                        {lead.course}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Source:</span>{' '}
                      <span className="font-medium text-slate-800">
                        {lead.source}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Follow-up:</span>{' '}
                      <span
                        className={`font-semibold ${
                          overdue ? 'text-rose-600' : 'text-slate-800'
                        }`}
                      >
                        {formatDateIST(lead.nextFollowUpDate)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Added:</span>{' '}
                      <span>{formatDateIST(lead.createdAt)}</span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <Link
                      to={`/leads/${lead._id}`}
                      className="flex-1 rounded-lg bg-blue-50 py-1.5 text-center text-xs font-semibold text-blue-700"
                    >
                      View & History
                    </Link>
                    <Link
                      to={`/leads/${lead._id}/edit`}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => setLeadToDelete(lead)}
                      className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm shadow-sm sm:flex-row">
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span>
                Page{' '}
                <strong className="text-slate-900">
                  {pagination.currentPage}
                </strong>{' '}
                of{' '}
                <strong className="text-slate-900">
                  {pagination.totalPages}
                </strong>{' '}
                ({pagination.totalRecords} total)
              </span>

              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                aria-label="Rows per page"
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700"
              >
                <option value={10}>10 / page</option>
                <option value={20}>20 / page</option>
                <option value={50}>50 / page</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!pagination.hasPrevPage}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ← Previous
              </button>
              <button
                type="button"
                disabled={!pagination.hasNextPage}
                onClick={() => setPage((prev) => prev + 1)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next →
              </button>
            </div>
          </div>
        </>
      )}

      {/* Cascade Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(leadToDelete)}
        title={`Delete ${leadToDelete?.leadId || 'Lead'}?`}
        message={
          leadToDelete
            ? `You are about to permanently delete ${leadToDelete.fullName} (${leadToDelete.mobile}) along with all of their logged interaction history. This action cannot be undone.`
            : ''
        }
        confirmLabel="Yes, Delete Lead"
        loading={deleting}
        onCancel={() => setLeadToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};

export default LeadsListPage;