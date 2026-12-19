import { LEAD_SOURCES, LEAD_STATUSES } from './constants';

/**
 * Strips spaces, hyphens, brackets, leading '+91' / '91' (12 digits),
 * or leading '0' (11 digits) to produce a clean 10-digit Indian mobile string.
 */
export const normalizeIndianMobile = (rawMobile) => {
  if (!rawMobile) return '';

  let digits = String(rawMobile).replace(/\D/g, '');

  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  return digits;
};

/**
 * Checks whether the input normalizes to a valid 10-digit Indian mobile number (starts with 6-9).
 */
export const isValidIndianMobile = (rawMobile) => {
  const normalized = normalizeIndianMobile(rawMobile);
  return /^[6-9]\d{9}$/.test(normalized);
};

/**
 * Basic email check (email is optional, so empty string is valid).
 */
export const isValidEmail = (email) => {
  if (!email || !email.trim()) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
};

/**
 * Validates all LeadForm fields before calling the API.
 * Returns an object of { fieldName: errorMessage }. Empty object means valid.
 */
export const validateLeadForm = (values) => {
  const errors = {};

  const fullName = (values.fullName || '').trim();
  if (!fullName) {
    errors.fullName = 'Full name is required.';
  } else if (fullName.length < 2 || fullName.length > 100) {
    errors.fullName = 'Full name must be between 2 and 100 characters.';
  }

  if (!values.mobile || !values.mobile.trim()) {
    errors.mobile = 'Mobile number is required.';
  } else if (!isValidIndianMobile(values.mobile)) {
    errors.mobile =
      'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.';
  }

  if (values.email && !isValidEmail(values.email)) {
    errors.email = 'Please enter a valid email address.';
  }

  const course = (values.course || '').trim();
  if (!course) {
    errors.course = 'Course or service is required.';
  } else if (course.length > 100) {
    errors.course = 'Course or service cannot exceed 100 characters.';
  }

  if (!LEAD_SOURCES.includes(values.source)) {
    errors.source = 'Please select a valid lead source.';
  }

  if (!LEAD_STATUSES.includes(values.status)) {
    errors.status = 'Please select a valid status.';
  }

  if (values.remarks && values.remarks.length > 1000) {
    errors.remarks = 'Remarks cannot exceed 1000 characters.';
  }

  return errors;
};