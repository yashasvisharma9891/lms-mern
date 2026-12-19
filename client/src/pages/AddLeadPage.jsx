import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import axiosInstance from '../api/axiosInstance';
import LeadForm from '../components/LeadForm';

const AddLeadPage = () => {
  const navigate = useNavigate();

  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [serverFieldErrors, setServerFieldErrors] = useState({});
  const [duplicateLead, setDuplicateLead] = useState(null);
  const [addAnother, setAddAnother] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const handleCreateLead = async (payload) => {
    setSubmitting(true);
    setServerError('');
    setServerFieldErrors({});
    setDuplicateLead(null);

    try {
      const res = await axiosInstance.post('/leads', payload);
      const createdLead = res.data?.data?.lead;
      const successMessage =
        res.data?.message || `Lead ${createdLead?.leadId || ''} created successfully.`;

      toast.success(successMessage);

      if (addAnother) {
        // Incrementing formKey cleanly remounts LeadForm with fresh empty inputs
        setFormKey((prev) => prev + 1);
      } else if (createdLead?._id) {
        navigate(`/leads/${createdLead._id}`);
      } else {
        navigate('/leads');
      }
    } catch (err) {
      const status = err.response?.status;
      const responseData = err.response?.data;
      const message =
        responseData?.message || 'Failed to create lead. Please try again.';

      // 409 Conflict -> Duplicate mobile number found
      if (status === 409 && responseData?.data?.existingLead) {
        setDuplicateLead(responseData.data.existingLead);
        toast.error('Duplicate mobile number detected.');
      } else {
        // Map any field-level express-validator errors back onto form inputs
        if (Array.isArray(responseData?.data?.errors)) {
          const mapped = {};
          responseData.data.errors.forEach((item) => {
            if (item.field) mapped[item.field] = item.message;
          });
          setServerFieldErrors(mapped);
        }
        setServerError(message);
        toast.error(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Add New Lead</h2>
          <p className="mt-1 text-sm text-slate-500">
            Enter enquiry details below. Lead ID (e.g., LMS-0004) and Date Added are generated automatically.
          </p>
        </div>

        <Link
          to="/leads"
          className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          ← Back to All Leads
        </Link>
      </div>

      {/* Main Form Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        {/* Quick Data-Entry Toggle */}
        <div className="mb-6 flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
          <div>
            <p className="text-sm font-medium text-slate-800">
              Fast Entry Mode
            </p>
            <p className="text-xs text-slate-500">
              Stay on this page and reset the form automatically after saving a lead.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={addAnother}
              onChange={(e) => setAddAnother(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="hidden sm:inline">Add another after saving</span>
          </label>
        </div>

        <LeadForm
          key={formKey}
          onSubmit={handleCreateLead}
          submitLabel={addAnother ? 'Save & Add Another' : 'Create Lead'}
          submitting={submitting}
          serverError={serverError}
          serverFieldErrors={serverFieldErrors}
          duplicateLead={duplicateLead}
          onCancel={() => navigate('/leads')}
        />
      </div>
    </div>
  );
};

export default AddLeadPage;