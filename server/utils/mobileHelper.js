/**
 * Normalizes an Indian mobile number by removing spaces, hyphens, brackets,
 * leading '+91', '91' (when 12 digits), or leading '0' (when 11 digits).
 *
 * Examples:
 *  "+91 98765-43210" -> "9876543210"
 *  "09876543210"     -> "9876543210"
 *  "91 98765 43210"  -> "9876543210"
 */
const normalizeMobile = (rawMobile) => {
  if (rawMobile === null || rawMobile === undefined) {
    return '';
  }

  // Strip everything except digits (0-9)
  let digits = String(rawMobile).replace(/\D/g, '');

  // Remove country code '91' if user typed +91 or 91 before a 10-digit number
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }
  // Remove trunk prefix '0' if user typed 09876543210
  else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  return digits;
};

/**
 * Validates that a normalized mobile number is a valid 10-digit Indian number
 * starting with 6, 7, 8, or 9.
 */
const isValidIndianMobile = (rawMobile) => {
  const normalized = normalizeMobile(rawMobile);
  return /^[6-9]\d{9}$/.test(normalized);
};

module.exports = {
  normalizeMobile,
  isValidIndianMobile,
};