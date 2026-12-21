import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import axiosInstance from '../api/axiosInstance';
import StatusBadge from '../components/StatusBadge';
import ConfirmModal from '../components/ConfirmModal';
import { INTERACTION_METHODS, LEAD_STATUSES } from '../utils/constants';
import {
  formatDateIST,
  formatDateTimeIST,
  isFollowUpOverdueIST,
} from '../utils/dateUtils';

const METHOD_BADGE_STYLES = {
  Call: 'bg-blue-50 text-blue-700 border-blue-200',
  WhatsApp: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Email: 'bg-violet-50 text-violet-700 border-violet-200',
  'Walk-in': 'bg-amber-50 text-amber-700 border-amber-200',
};

const LeadDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [lead, setLead] = useState(null);
  const [interactions, setInteractions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState('');

  // Append-only Interaction Form state
  const [method, setMethod] = useState('Call');
  const [summary, setSummary] = useState('');
  const [responseText, setResponseText] = useState('');
  const [statusAfter, setStatusAfter] = useState('Contacted');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [submittingInteraction, setSubmittingInteraction] = useState(false);
  const [interactionError, setInteractionError] = useState('');

  // Delete modal state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchLeadDetails = useCallback(async () => {
    setLoading(true);
    setNotFoundError('');

    try {
      const res = await axiosInstance.get(`/leads/${id}`);
      const fetchedLead = res.data?.data?.lead;
      const fetchedInteractions = res.data?.data?.interactions || [];

      setLead(fetchedLead);
      setInteractions(fetchedInteractions);
      // Pre-select the lead's current status in the Log Interaction form
      if (fetchedLead?.status) {
        setStatusAfter(
          fetchedLead.status === 'New' ? 'Contacted' : fetchedLead.status
        );
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Lead not found.';
      setNotFoundError(msg);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchLeadDetails();
  }, [fetchLeadDetails]);

  const isClosedStatusAfter =
    statusAfter === 'Converted' || statusAfter === 'Lost';

  const handleAddInteraction = async (e) => {
    e.preventDefault();
    setInteractionError('');

    if (summary.trim().length < 2) {
      setInteractionError('Please enter a short discussion summary (at least 2 characters).');
      return;
    }

    setSubmittingInteraction(true);
    try {
      const payload = {
        method,
        summary: summary.trim(),
        response: responseText.trim(),
        statusAfter,
      };

      // Only send nextFollowUpDate if operator chose one (or leave empty for closed leads)
      if (!isClosedStatusAfter && nextFollowUpDate) {
        payload.nextFollowUpDate = nextFollowUpDate;
      }

      const res = await axiosInstance.post(`/interactions/${id}`, payload);
      const { interaction: newInteraction, lead: updatedLead } = res.data.data;

      // Immediately update both the lead header and append-only timeline
      setLead(updatedLead);
      setInteractions((prev) => [newInteraction, ...prev]);

      // Reset inputs for the next interaction
      setSummary('');
      setResponseText('');
      setNextFollowUpDate('');
      setStatusAfter(updatedLead.status);

      toast.success(
        res.data?.message || 'Interaction logged and lead status synced.'
      );
    } catch (err) {
      const msg =
        err.response?.data?.message || 'Failed to save interaction.';
      setInteractionError(msg);
      toast.error(msg);
    } finally {
      setSubmittingInteraction(false);
    }
  };

  const handleDeleteLead = async () => {
    setDeleting(true);
    try {
      const res = await axiosInstance.delete(`/leads/${id}`);
      toast.success(res.data?.message || 'Lead deleted successfully.');
      navigate('/leads', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete lead.');
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-20">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
        <p className="mt-3 text-sm text-slate-500">Loading lead details...</p>
      </div>
    );
  }

  if (notFoundError || !lead) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Lead Not Found</h2>
        <p className="mt-2 text-sm text-slate-600">
          {notFoundError || 'This lead may have been deleted or the URL is invalid.'}
        </p>
        <Link
          to="/leads"
          className="mt-5 inline-flex rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          ← Back to All Leads
        </Link>
      </div>
    );
  }

  const overdue = isFollowUpOverdueIST(lead.nextFollowUpDate, lead.status);

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/leads"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            ← All Leads
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold text-slate-900">
                {lead.fullName}
              </h2>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                {lead.leadId}
              </span>
              <StatusBadge status={lead.status} />
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Added on {formatDateTimeIST(lead.createdAt)} IST
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`tel:+91${lead.mobile}`}
            className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
          >
            Call
          </a>
          <a
            href={`https://wa.me/91${lead.mobile}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            WhatsApp
          </a>
          <Link
            to={`/leads/${lead._id}/edit`}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Edit Lead
          </Link>
          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            Delete
          </button>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN (5 cols): Lead Profile + Log New Interaction Form */}
        <div className="space-y-6 lg:col-span-5">
          {/* Lead Profile Details Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              Lead Information
            </h3>

            <dl className="mt-4 divide-y divide-slate-100 text-sm">
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-slate-500">Mobile</dt>
                <dd className="font-semibold text-slate-900">+91 {lead.mobile}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-slate-500">Email</dt>
                <dd className="truncate font-medium text-slate-800">
                  {lead.email || '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-slate-500">Course / Service</dt>
                <dd className="text-right font-semibold text-slate-900">
                  {lead.course}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-slate-500">Lead Source</dt>
                <dd className="font-medium text-slate-800">{lead.source}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-slate-500">Next Follow-up</dt>
                <dd
                  className={`font-semibold ${
                    overdue ? 'text-rose-600' : 'text-slate-900'
                  }`}
                >
                  {formatDateIST(lead.nextFollowUpDate)}
                  {overdue && (
                    <span className="ml-1.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rose-700">
                      Overdue
                    </span>
                  )}
                </dd>
              </div>
            </dl>

            <div className="mt-4 rounded-xl bg-slate-50 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Initial Remarks / Notes
              </p>
              <p className="mt-1 whitespace-pre-line text-sm text-slate-700">
                {lead.remarks || 'No remarks added yet.'}
              </p>
            </div>
          </div>

          {/* Append-Only Log Interaction Form */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Log New Interaction
              </h3>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                Append-Only
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Saves a permanent record in history and automatically syncs the lead&apos;s current status & follow-up date.
            </p>

            {interactionError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
              >
                {interactionError}
              </div>
            )}

            <form onSubmit={handleAddInteraction} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="method"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Method <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="method"
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  >
                    {INTERACTION_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="statusAfter"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Updated Status <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="statusAfter"
                    value={statusAfter}
                    onChange={(e) => {
                      const next = e.target.value;
                      setStatusAfter(next);
                      if (next === 'Converted' || next === 'Lost') {
                        setNextFollowUpDate('');
                      }
                    }}
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  >
                    {LEAD_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="summary"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Discussion Summary <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="summary"
                  rows={3}
                  maxLength={1000}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="What was discussed during this call, message, or visit?"
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="responseText"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Lead&apos;s Response{' '}
                  <span className="font-normal text-slate-400">(Optional)</span>
                </label>
                <input
                  id="responseText"
                  type="text"
                  maxLength={500}
                  value={responseText}
                  onChange={(e) => setResponseText(e.target.value)}
                  placeholder="e.g., Asked for brochure, will visit Saturday"
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="interactionFollowUp"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Next Follow-up Date{' '}
                  <span className="font-normal text-slate-400">(Optional)</span>
                </label>
                <input
                  id="interactionFollowUp"
                  type="date"
                  disabled={isClosedStatusAfter}
                  value={nextFollowUpDate}
                  onChange={(e) => setNextFollowUpDate(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                />
                {isClosedStatusAfter && (
                  <p className="mt-1 text-xs text-slate-500">
                    Cleared automatically when marking a lead {statusAfter}.
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submittingInteraction}
                className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submittingInteraction ? 'Logging Interaction...' : 'Save Interaction'}
              </button>
            </form>
          </div>
        </div>

        {/* RIGHT COLUMN (7 cols): Append-Only Interaction Timeline */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Lead Communication History
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Permanent append-only audit trail (newest first)
                </p>
              </div>
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                {interactions.length}{' '}
                {interactions.length === 1 ? 'Entry' : 'Entries'}
              </span>
            </div>

            {interactions.length === 0 ? (
              <div className="py-14 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  No interactions logged yet.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Use the &ldquo;Log New Interaction&rdquo; form on the left to record your first call, WhatsApp chat, email, or walk-in visit.
                </p>
              </div>
            ) : (
              <ol className="relative mt-6 space-y-6 border-l-2 border-slate-200 pl-5">
                {interactions.map((item) => (
                  <li key={item._id} className="relative">
                    {/* Timeline dot */}
                    <span className="absolute -left-[27px] top-1.5 flex h-3.5 w-3.5 rounded-full border-2 border-white bg-blue-600 ring-2 ring-blue-100" />

                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${
                              METHOD_BADGE_STYLES[item.method] ||
                              'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {item.method}
                          </span>
                          <StatusBadge status={item.statusAfter} />
                        </div>

                        <span className="text-xs font-medium text-slate-500">
                          {formatDateTimeIST(item.interactionDate || item.createdAt)} IST
                        </span>
                      </div>

                      <p className="mt-3 whitespace-pre-line text-sm text-slate-800">
                        {item.summary}
                      </p>

                      {item.response && (
                        <div className="mt-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700">
                          <span className="font-semibold text-slate-500">
                            Response:{' '}
                          </span>
                          {item.response}
                        </div>
                      )}

                      {item.nextFollowUpDate && (
                        <p className="mt-2.5 text-xs font-medium text-slate-600">
                          Follow-up set for:{' '}
                          <span className="font-semibold text-slate-900">
                            {formatDateIST(item.nextFollowUpDate)}
                          </span>
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={showDeleteModal}
        title={`Delete ${lead.leadId}?`}
        message={`Permanently delete ${lead.fullName} (${lead.mobile}) and all ${interactions.length} interaction history record(s)? This cannot be undone.`}
        confirmLabel="Yes, Delete Lead"
        loading={deleting}
        onCancel={() => setShowDeleteModal(false)}
        onConfirm={handleDeleteLead}
      />
    </div>
  );
};

export default LeadDetailsPage;