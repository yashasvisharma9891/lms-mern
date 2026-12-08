/**
 * Escapes special regular expression characters from user input
 * so searching for strings like "C++", "(98765)", or "a.b" never crashes
 * MongoDB $regex or allows ReDoS attacks.
 */
const escapeRegex = (text) => {
  if (typeof text !== 'string') {
    return '';
  }
  return text.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

/**
 * Cleans partial or full Indian mobile search text by removing spaces, hyphens,
 * brackets, and leading '+91' / '0' so partial lookups match normalized numbers.
 * Example: "+91 98765" -> "98765"
 */
const cleanMobileQuery = (raw) => {
  if (!raw) return '';
  let cleaned = String(raw).trim();
  if (cleaned.startsWith('+91')) {
    cleaned = cleaned.slice(3);
  }
  cleaned = cleaned.replace(/\D/g, '');
  if (cleaned.length === 12 && cleaned.startsWith('91')) {
    cleaned = cleaned.slice(2);
  } else if (cleaned.length === 11 && cleaned.startsWith('0')) {
    cleaned = cleaned.slice(1);
  }
  return cleaned;
};

module.exports = {
  escapeRegex,
  cleanMobileQuery,
};