import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LEAD_SOURCES, LEAD_STATUSES } from '../utils/constants';
import {
  normalizeIndianMobile,
  isValidIndianMobile,
  validateLeadForm,
} from '../utils/validators';
import StatusBadge from './StatusBadge';

const DEFAULT_VALUES = {
  fullName: '',
  mobile: '',
  email: '',
  course: '',
  source: 'Google',
  status: 'New',
  nextFollowUpDate: '',
  remarks: '',
};

const LeadForm = ({
  initialValues = null,
  onSubmit,
  submitLabel = 'Save Lead',
  submitting = false,
  serverError = '',
  serverFieldErrors = {},
  duplicateLead = null,
  onCancel,
  isEditMode = false,
}) => {
  const [formData, setFormData] = useState({
    ...DEFAULT_VALUES,
    ...(initialValues || {}),
  });
  const [fieldErrors, setFieldErrors] = useState({});

  // Sync form when initialValues load asynchronously (used by Edit Lead in Phase 13)
  useEffect(() => {
    if (initialValues) {
      setFormData({
        ...DEFAULT_VALUES,
        ...initialValues,
      });
    }
  }, [initialValues]);

  // Merge backend field validation errors if returned by express-validator
  useEffect(() => {
    if (serverFieldErrors && Object.keys(serverFieldErrors).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...serverFieldErrors }));
    }
  }, [serverFieldErrors]);

  const isClosedStatus =
    formData.status === 'Converted' || formData.status === 'Lost';

  const normalizedPreview = normalizeIndianMobile(formData.mobile);
  const showNormalizedHint =
    formData.mobile.trim() !== '' &&
    formData.mobile.trim() !== normalizedPreview &&
    isValidIndianMobile(formData.mobile);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => {
      const updated = { ...prev, [name]: value };
      // Automatically clear follow-up date when switching to Converted or Lost
      if (name === 'status' && (value === 'Converted' || value === 'Lost')) {
        updated.nextFollowUpDate = '';
      }
      return updated;
    });

    // Clear field error as soon as the operator corrects it
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleReset = () => {
    setFormData({ ...DEFAULT_VALUES, ...(initialValues || {}) });
    setFieldErrors({});
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const errors = validateLeadForm(formData);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    // Send clean, trimmed payload to parent page handler
    const payload = {
      fullName: formData.fullName.trim(),
      mobile: normalizeIndianMobile(formData.mobile),
      email: formData.email.trim(),
      course: formData.course.trim(),
      source: formData.source,
      status: formData.status,
      nextFollowUpDate: isClosedStatus ? '' : formData.nextFollowUpDate,
      remarks: formData.remarks.trim(),
    };

    onSubmit(payload);
  };

  const inputBaseClass =
    'mt-1.5 block w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2';
  const getInputClass = (field) =>
    `${inputBaseClass} ${
      fieldErrors[field]
        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
        : 'border-slate-300 focus:border-blue-500 focus:ring-blue-100'
    }`;

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {/* Duplicate Mobile Alert Banner (from backend 409 Conflict) */}
      {duplicateLead && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-amber-950">
                Duplicate Mobile Number Detected
              </p>
              <p className="mt-1 text-amber-800">
                Mobile <span className="font-semibold">{duplicateLead.mobile}</span>{' '}
                is already registered under{' '}
                <span className="font-semibold">
                  {duplicateLead.leadId} — {duplicateLead.fullName}
                </span>
                .
              </p>
              <div className="mt-2">
                <StatusBadge status={duplicateLead.status} />
              </div>
            </div>

            <Link
              to={`/leads/${duplicateLead._id}`}
              className="inline-flex shrink-0 items-center justify-center rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-700"
            >
              View Existing Lead ({duplicateLead.leadId})
            </Link>
          </div>
        </div>
      )}

      {/* General API Error Banner */}
      {serverError && !duplicateLead && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {serverError}
        </div>
      )}

      {/* Two-column responsive grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Full Name */}
        <div>
          <label
            htmlFor="fullName"
            className="block text-sm font-medium text-slate-700"
          >
            Full Name <span className="text-rose-500">*</span>
          </label>
          <input
            id="fullName"
            name="fullName"
            type="text"
            value={formData.fullName}
            onChange={handleChange}
            placeholder="e.g., Aarav Sharma"
            className={getInputClass('fullName')}
          />
          {fieldErrors.fullName && (
            <p className="mt-1 text-xs font-medium text-rose-600">
              {fieldErrors.fullName}
            </p>
          )}
        </div>

        {/* Mobile Number */}
        <div>
          <label
            htmlFor="mobile"
            className="block text-sm font-medium text-slate-700"
          >
            Mobile Number (India) <span className="text-rose-500">*</span>
          </label>
          <input
            id="mobile"
            name="mobile"
            type="tel"
            value={formData.mobile}
            onChange={handleChange}
            placeholder="e.g., 9876543210 or +91 98765-43210"
            className={getInputClass('mobile')}
          />
          {showNormalizedHint && !fieldErrors.mobile && (
            <p className="mt-1 text-xs font-medium text-emerald-700">
              Will be saved as: {normalizedPreview}
            </p>
          )}
          {fieldErrors.mobile && (
            <p className="mt-1 text-xs font-medium text-rose-600">
              {fieldErrors.mobile}
            </p>
          )}
        </div>

        {/* Email (Optional) */}
        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium text-slate-700"
          >
            Email Address{' '}
            <span className="text-xs font-normal text-slate-400">(Optional)</span>
          </label>
          <input
            id="email"
            name="email"
            type="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="e.g., aarav@example.com"
            className={getInputClass('email')}
          />
          {fieldErrors.email && (
            <p className="mt-1 text-xs font-medium text-rose-600">
              {fieldErrors.email}
            </p>
          )}
        </div>

        {/* Course / Service */}
        <div>
          <label
            htmlFor="course"
            className="block text-sm font-medium text-slate-700"
          >
            Course / Service Interested In <span className="text-rose-500">*</span>
          </label>
          <input
            id="course"
            name="course"
            type="text"
            value={formData.course}
            onChange={handleChange}
            placeholder="e.g., Full Stack MERN, Data Analytics, Python"
            className={getInputClass('course')}
          />
          {fieldErrors.course && (
            <p className="mt-1 text-xs font-medium text-rose-600">
              {fieldErrors.course}
            </p>
          )}
        </div>

        {/* Lead Source */}
        <div>
          <label
            htmlFor="source"
            className="block text-sm font-medium text-slate-700"
          >
            Lead Source <span className="text-rose-500">*</span>
          </label>
          <select
            id="source"
            name="source"
            value={formData.source}
            onChange={handleChange}
            className={`${getInputClass('source')} bg-white`}
          >
            {LEAD_SOURCES.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>
          {fieldErrors.source && (
            <p className="mt-1 text-xs font-medium text-rose-600">
              {fieldErrors.source}
            </p>
          )}
        </div>

        {/* Status */}
        <div>
          <label
            htmlFor="status"
            className="block text-sm font-medium text-slate-700"
          >
            Lead Status <span className="text-rose-500">*</span>
          </label>
          <select
            id="status"
            name="status"
            value={formData.status}
            onChange={handleChange}
            className={`${getInputClass('status')} bg-white`}
          >
            {LEAD_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          {fieldErrors.status && (
            <p className="mt-1 text-xs font-medium text-rose-600">
              {fieldErrors.status}
            </p>
          )}
        </div>

        {/* Next Follow-up Date */}
        <div className="md:col-span-2">
          <label
            htmlFor="nextFollowUpDate"
            className="block text-sm font-medium text-slate-700"
          >
            Next Follow-up Date{' '}
            <span className="text-xs font-normal text-slate-400">(Optional)</span>
          </label>
          <input
            id="nextFollowUpDate"
            name="nextFollowUpDate"
            type="date"
            disabled={isClosedStatus}
            value={formData.nextFollowUpDate}
            onChange={handleChange}
            className={`${getInputClass('nextFollowUpDate')} max-w-xs disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400`}
          />
          {isClosedStatus ? (
            <p className="mt-1 text-xs text-slate-500">
              Follow-up date is cleared automatically for {formData.status} leads.
            </p>
          ) : (
            <p className="mt-1 text-xs text-slate-500">
              Schedule a date to track this lead in your Today / Upcoming Follow-up queues.
            </p>
          )}
        </div>

        {/* Initial Remarks */}
        <div className="md:col-span-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="remarks"
              className="block text-sm font-medium text-slate-700"
            >
              Remarks / Notes{' '}
              <span className="text-xs font-normal text-slate-400">(Optional)</span>
            </label>
            <span className="text-xs text-slate-400">
              {formData.remarks.length} / 1000
            </span>
          </div>
          <textarea
            id="remarks"
            name="remarks"
            rows={4}
            maxLength={1000}
            value={formData.remarks}
            onChange={handleChange}
            placeholder="e.g., Enquired about weekend batch timings, prefers call after 6 PM..."
            className={getInputClass('remarks')}
          />
          {fieldErrors.remarks && (
            <p className="mt-1 text-xs font-medium text-rose-600">
              {fieldErrors.remarks}
            </p>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-5">
        {!isEditMode && (
          <button
            type="button"
            onClick={handleReset}
            disabled={submitting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            Clear Form
          </button>
        )}

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
};

export default LeadForm;