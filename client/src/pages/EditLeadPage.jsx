import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import axiosInstance from '../api/axiosInstance';
import LeadForm from '../components/LeadForm';
import { toDateInputValueIST } from '../utils/dateUtils';

const EditLeadPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [leadMeta, setLeadMeta] = useState(null);
  const [initialValues, setInitialValues] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [serverFieldErrors, setServerFieldErrors] = useState({});

  useEffect(() => {
    const fetchLead = async () => {
      setLoading(true);
      setLoadError('');

      try {
        const res = await axiosInstance.get(`/leads/${id}`);
        const lead = res.data?.data?.lead;

        if (!lead) {
          setLoadError('Lead not found.');
          return;
        }

        setLeadMeta({ leadId: lead.leadId, fullName: lead.fullName });
        setInitialValues({
          fullName: lead.fullName || '',
          mobile: lead.mobile || '',
          email: lead.email || '',
          course: lead.course || '',
          source: lead.source || 'Other',
          status: lead.status || 'New',
          nextFollowUpDate: toDateInputValueIST(lead.nextFollowUpDate),
          remarks: lead.remarks || '',
        });
      } catch (err) {
        setLoadError(
          err.response?.data?.message || 'Failed to load lead details.'
        );
      } finally {
        setLoading(false);
      }
    };

    fetchLead();
  }, [id]);

  const handleUpdateLead = async (payload) => {
    setSubmitting(true);
    setServerError('');
    setServerFieldErrors({});

    try {
      const res = await axiosInstance.put(`/leads/${id}`, payload);
      toast.success(res.data?.message || 'Lead updated successfully.');
      navigate(`/leads/${id}`);
    } catch (err) {
      const responseData = err.response?.data;
      const message =
        responseData?.message || 'Failed to update lead. Please try again.';

      if (Array.isArray(responseData?.data?.errors)) {
        const mapped = {};
        responseData.data.errors.forEach((item) => {
          if (item.field) mapped[item.field] = item.message;
        });
        setServerFieldErrors(mapped);
      }

      setServerError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-20">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
        <p className="mt-3 text-sm text-slate-500">Loading lead for editing...</p>
      </div>
    );
  }

  if (loadError || !initialValues) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Unable to Edit Lead</h2>
        <p className="mt-2 text-sm text-slate-600">{loadError}</p>
        <Link
          to="/leads"
          className="mt-5 inline-flex rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          ← Back to All Leads
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Edit Lead — {leadMeta?.leadId}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Update details for {leadMeta?.fullName}. Lead ID remains immutable.
          </p>
        </div>

        <Link
          to={`/leads/${id}`}
          className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          ← Back to Lead Details
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <LeadForm
          initialValues={initialValues}
          isEditMode
          submitLabel="Save Changes"
          submitting={submitting}
          serverError={serverError}
          serverFieldErrors={serverFieldErrors}
          onSubmit={handleUpdateLead}
          onCancel={() => navigate(`/leads/${id}`)}
        />
      </div>
    </div>
  );
};

export default EditLeadPage;