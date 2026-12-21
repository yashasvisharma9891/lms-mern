import { useEffect, useState } from 'react';
import { INTERACTION_METHODS, LEAD_STATUSES } from '../utils/constants';
import { getTodayISTInputString, toDateInputValueIST } from '../utils/dateUtils';

/**
 * Modal 1: Reschedule an active lead's next follow-up date
 * Wired to PATCH /api/followups/:leadId/reschedule
 */
export const RescheduleModal = ({
  lead,
  submitting = false,
  onClose,
  onSubmit,
}) => {
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (lead) {
      setNextFollowUpDate(
        toDateInputValueIST(lead.nextFollowUpDate) || getTodayISTInputString()
      );
      setRemarks(lead.remarks || '');
      setError('');
    }
  }, [lead]);

  useEffect(() => {
    if (!lead) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lead, submitting, onClose]);

  if (!lead) return null;

  const handleFormSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!nextFollowUpDate) {
      setError('Please select a new follow-up date.');
      return;
    }

    onSubmit(lead._id, {
      nextFollowUpDate,
      remarks: remarks.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reschedule-modal-title"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3
          id="reschedule-modal-title"
          className="text-lg font-bold text-slate-900"
        >
          Reschedule Follow-up
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          {lead.leadId} — <span className="font-semibold">{lead.fullName}</span>{' '}
          ({lead.mobile})
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="rescheduleDate"
              className="block text-xs font-semibold text-slate-700"
            >
              New Follow-up Date (IST) <span className="text-rose-500">*</span>
            </label>
            <input
              id="rescheduleDate"
              type="date"
              value={nextFollowUpDate}
              onChange={(e) => setNextFollowUpDate(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              htmlFor="rescheduleRemarks"
              className="block text-xs font-semibold text-slate-700"
            >
              Remarks / Reason{' '}
              <span className="font-normal text-slate-400">(Optional)</span>
            </label>
            <textarea
              id="rescheduleRemarks"
              rows={3}
              maxLength={1000}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g., Lead requested callback tomorrow afternoon"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save New Date'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/**
 * Modal 2: Mark a follow-up completed, log communication to append-only history,
 * and optionally schedule the next follow-up date (or leave empty to clear queue)
 * Wired to POST /api/followups/:leadId/complete
 */
export const CompleteFollowUpModal = ({
  lead,
  submitting = false,
  onClose,
  onSubmit,
}) => {
  const [method, setMethod] = useState('Call');
  const [statusAfter, setStatusAfter] = useState('Contacted');
  const [summary, setSummary] = useState('');
  const [responseText, setResponseText] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (lead) {
      setMethod('Call');
      setStatusAfter(lead.status === 'New' ? 'Contacted' : lead.status);
      setSummary('');
      setResponseText('');
      setNextFollowUpDate('');
      setError('');
    }
  }, [lead]);

  useEffect(() => {
    if (!lead) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lead, submitting, onClose]);

  if (!lead) return null;

  const isClosedStatus =
    statusAfter === 'Converted' || statusAfter === 'Lost';

  const handleFormSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (summary.trim().length < 2) {
      setError('Please enter a short discussion summary (at least 2 characters).');
      return;
    }

    const payload = {
      method,
      summary: summary.trim(),
      response: responseText.trim(),
      statusAfter,
    };

    if (!isClosedStatus && nextFollowUpDate) {
      payload.nextFollowUpDate = nextFollowUpDate;
    }

    onSubmit(lead._id, payload);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="complete-modal-title"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3
          id="complete-modal-title"
          className="text-lg font-bold text-slate-900"
        >
          Complete Follow-up & Log History
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          {lead.leadId} — <span className="font-semibold">{lead.fullName}</span>{' '}
          ({lead.course})
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="completeMethod"
                className="block text-xs font-semibold text-slate-700"
              >
                Communication Method <span className="text-rose-500">*</span>
              </label>
              <select
                id="completeMethod"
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
                htmlFor="completeStatus"
                className="block text-xs font-semibold text-slate-700"
              >
                Updated Status <span className="text-rose-500">*</span>
              </label>
              <select
                id="completeStatus"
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
              htmlFor="completeSummary"
              className="block text-xs font-semibold text-slate-700"
            >
              Discussion Summary <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="completeSummary"
              rows={3}
              maxLength={1000}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Summarize what was discussed during this follow-up..."
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              htmlFor="completeResponse"
              className="block text-xs font-semibold text-slate-700"
            >
              Lead&apos;s Response{' '}
              <span className="font-normal text-slate-400">(Optional)</span>
            </label>
            <input
              id="completeResponse"
              type="text"
              maxLength={500}
              value={responseText}
              onChange={(e) => setResponseText(e.target.value)}
              placeholder="e.g., Confirmed demo class attendance or paid registration"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              htmlFor="completeNextDate"
              className="block text-xs font-semibold text-slate-700"
            >
              Schedule Next Follow-up{' '}
              <span className="font-normal text-slate-400">
                (Leave blank to clear from pending queue)
              </span>
            </label>
            <input
              id="completeNextDate"
              type="date"
              disabled={isClosedStatus}
              value={nextFollowUpDate}
              onChange={(e) => setNextFollowUpDate(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
            />
            {isClosedStatus && (
              <p className="mt-1 text-xs text-slate-500">
                Pending follow-up will be cleared automatically for {statusAfter} leads.
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Completing...' : 'Mark Completed'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};