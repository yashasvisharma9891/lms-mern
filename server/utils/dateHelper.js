// India Standard Time (IST) is always UTC + 5 hours 30 minutes (no daylight saving)
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Returns the calendar date string ("YYYY-MM-DD") in IST for any given JS Date.
 */
const getISTDateString = (date = new Date()) => {
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  return shifted.toISOString().split('T')[0];
};

/**
 * Returns exact UTC Date boundaries for a specific IST calendar day ("YYYY-MM-DD").
 * Example for "2026-12-08":
 *   start -> 2026-12-07T18:30:00.000Z (Dec 8, 00:00:00.000 IST)
 *   end   -> 2026-12-08T18:29:59.999Z (Dec 8, 23:59:59.999 IST)
 */
const getISTDayRange = (istDateStr) => {
  const start = new Date(`${istDateStr}T00:00:00.000+05:30`);
  const end = new Date(`${istDateStr}T23:59:59.999+05:30`);
  return { dateStr: istDateStr, start, end };
};

/**
 * Returns today's IST date string along with its exact start and end Date boundaries.
 */
const getISTTodayRange = () => {
  const todayIST = getISTDateString(new Date());
  const { start: startOfToday, end: endOfToday } = getISTDayRange(todayIST);
  return { todayIST, startOfToday, endOfToday };
};

/**
 * Safely converts an incoming follow-up date value to a Date object or null.
 * A "YYYY-MM-DD" string parses as 00:00:00Z (which is 05:30 AM IST on that exact day),
 * safely falling inside that day's IST range.
 */
const parseFollowUpDate = (value) => {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  return new Date(value);
};

module.exports = {
  IST_OFFSET_MS,
  getISTDateString,
  getISTDayRange,
  getISTTodayRange,
  parseFollowUpDate,
};