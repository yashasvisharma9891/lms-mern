// Single source of truth for allowed enum values across the entire backend

const LEAD_STATUSES = [
  'New',
  'Contacted',
  'Interested',
  'Follow-up Scheduled',
  'Converted',
  'Lost',
];

const LEAD_SOURCES = [
  'Google',
  'Website',
  'Instagram',
  'Walk-in',
  'Referral',
  'Other',
];

const INTERACTION_METHODS = [
  'Call',
  'WhatsApp',
  'Email',
  'Walk-in',
];

module.exports = {
  LEAD_STATUSES,
  LEAD_SOURCES,
  INTERACTION_METHODS,
};