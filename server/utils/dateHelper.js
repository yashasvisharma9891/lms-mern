// India Standard Time (IST) is always UTC + 5 hours 30 minutes (no daylight saving)
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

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
 * Resolves a report period ("daily", "weekly", "monthly", "all") or custom "from"/"to"
 * into exact IST start/end UTC Date boundaries.
 */
const getISTPeriodRange = ({ period = 'all', from, to } = {}) => {
  // Custom date range takes priority whenever from or to is provided
  if (from || to) {
    return {
      period: 'custom',
      fromDateIST: from || null,
      toDateIST: to || null,
      start: from ? getISTDayRange(from).start : null,
      end: to ? getISTDayRange(to).end : null,
    };
  }

  const now = new Date();
  const todayIST = getISTDateString(now);

  if (period === 'daily') {
    const { start, end } = getISTDayRange(todayIST);
    return { period: 'daily', fromDateIST: todayIST, toDateIST: todayIST, start, end };
  }

  if (period === 'weekly') {
    // Last 7 days including today (IST)
    const sixDaysAgoIST = getISTDateString(new Date(now.getTime() - 6 * ONE_DAY_MS));
    return {
      period: 'weekly',
      fromDateIST: sixDaysAgoIST,
      toDateIST: todayIST,
      start: getISTDayRange(sixDaysAgoIST).start,
      end: getISTDayRange(todayIST).end,
    };
  }

  if (period === 'monthly') {
    // Current calendar month (1st of current IST month through today IST)
    const [year, month] = todayIST.split('-');
    const firstOfMonthIST = `${year}-${month}-01`;
    return {
      period: 'monthly',
      fromDateIST: firstOfMonthIST,
      toDateIST: todayIST,
      start: getISTDayRange(firstOfMonthIST).start,
      end: getISTDayRange(todayIST).end,
    };
  }

  // Default: all time (no date boundary)
  return {
    period: 'all',
    fromDateIST: null,
    toDateIST: null,
    start: null,
    end: null,
  };
};

/**
 * Formats a Date into "DD-MM-YYYY" (Indian format) in IST for CSV/Excel exports.
 */
const formatISTDate = (dateValue) => {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  const [year, month, day] = getISTDateString(date).split('-');
  return `${day}-${month}-${year}`;
};

/**
 * Formats a Date into "DD-MM-YYYY HH:mm IST" for CSV/Excel exports.
 */
const formatISTDateTime = (dateValue) => {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  const [datePart, timePart] = shifted.toISOString().split('T');
  const [year, month, day] = datePart.split('-');
  const hhmm = timePart.slice(0, 5);
  return `${day}-${month}-${year} ${hhmm}`;
};

/**
 * Safely converts an incoming follow-up date value to a Date object or null.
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
  getISTPeriodRange,
  formatISTDate,
  formatISTDateTime,
  parseFollowUpDate,
};