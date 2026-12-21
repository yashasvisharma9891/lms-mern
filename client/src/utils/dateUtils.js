const IST_TIMEZONE = 'Asia/Kolkata';

/**
 * Formats an ISO date into Indian readable date: e.g., "21 Dec 2026"
 */
export const formatDateIST = (dateValue) => {
  if (!dateValue) return '—';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
};

/**
 * Formats an ISO date into Indian readable date + time: e.g., "21 Dec 2026, 08:30 pm"
 */
export const formatDateTimeIST = (dateValue) => {
  if (!dateValue) return '—';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
};

/**
 * Converts a Date/ISO value into "YYYY-MM-DD" in IST for HTML <input type="date" />.
 */
export const toDateInputValueIST = (dateValue) => {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';

  // en-CA formats dates cleanly as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
};

/**
 * Returns today's calendar date string ("YYYY-MM-DD") in IST.
 */
export const getTodayISTInputString = () => toDateInputValueIST(new Date());

/**
 * Checks whether a lead's follow-up date is overdue (before today in IST)
 * for active (non-Converted, non-Lost) leads.
 */
export const isFollowUpOverdueIST = (dateValue, status) => {
  if (!dateValue || status === 'Converted' || status === 'Lost') return false;
  const followUpDay = toDateInputValueIST(dateValue);
  const todayDay = getTodayISTInputString();
  return Boolean(followUpDay && followUpDay < todayDay);
};