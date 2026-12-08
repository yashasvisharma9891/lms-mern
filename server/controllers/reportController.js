const ExcelJS = require('exceljs');
const Lead = require('../models/Lead');
const {
  getISTDateString,
  getISTPeriodRange,
  formatISTDate,
  formatISTDateTime,
} = require('../utils/dateHelper');
const { LEAD_STATUSES, LEAD_SOURCES } = require('../utils/constants');
const { escapeRegex } = require('../utils/queryHelper');

/**
 * Helper: Builds a shared MongoDB match filter from query parameters
 * so Analytics, CSV Export, and Excel Export all filter identically.
 */
const buildReportMatchFilter = (query) => {
  const { period = 'all', from, to, status, source, course } = query;
  const range = getISTPeriodRange({ period, from, to });

  const match = {};

  if (range.start || range.end) {
    match.createdAt = {};
    if (range.start) match.createdAt.$gte = range.start;
    if (range.end) match.createdAt.$lte = range.end;
  }

  if (status && status.trim()) {
    match.status = status.trim();
  }

  if (source && source.trim()) {
    match.source = source.trim();
  }

  if (course && course.trim()) {
    match.course = new RegExp(escapeRegex(course), 'i');
  }

  return { match, range };
};

/**
 * Helper: Calculates safe percentage rounded to 1 decimal place.
 */
const calcPercentage = (part, total) => {
  if (!total || total === 0) return 0;
  return Number(((part / total) * 100).toFixed(1));
};

/**
 * Helper: Runs the core analytics aggregation pipeline for a given match filter.
 * Reused by both JSON Reports and the Excel Summary sheet.
 */
const computeAnalyticsData = async (match) => {
  const pipeline = [];

  if (Object.keys(match).length > 0) {
    pipeline.push({ $match: match });
  }

  pipeline.push({
    $facet: {
      // 1. Overall KPI counters
      summary: [
        {
          $group: {
            _id: null,
            totalLeads: { $sum: 1 },
            convertedLeads: {
              $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] },
            },
            lostLeads: {
              $sum: { $cond: [{ $eq: ['$status', 'Lost'] }, 1, 0] },
            },
            pendingFollowUps: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $not: [{ $in: ['$status', ['Converted', 'Lost']] }] },
                      { $ne: ['$nextFollowUpDate', null] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ],

      // 2. Status-wise breakdown
      statusWise: [
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ],

      // 3. Leads per Day (IST timezone)
      leadsPerDay: [
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$createdAt',
                timezone: '+05:30',
              },
            },
            total: { $sum: 1 },
            converted: {
              $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] },
            },
            lost: {
              $sum: { $cond: [{ $eq: ['$status', 'Lost'] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
      ],

      // 4. Leads per Month (IST timezone)
      leadsPerMonth: [
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m',
                date: '$createdAt',
                timezone: '+05:30',
              },
            },
            total: { $sum: 1 },
            converted: {
              $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] },
            },
            lost: {
              $sum: { $cond: [{ $eq: ['$status', 'Lost'] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
      ],

      // 5. Course/Service-wise breakdown
      courseWise: [
        {
          $group: {
            _id: '$course',
            total: { $sum: 1 },
            converted: {
              $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] },
            },
            lost: {
              $sum: { $cond: [{ $eq: ['$status', 'Lost'] }, 1, 0] },
            },
          },
        },
        { $sort: { total: -1, _id: 1 } },
      ],

      // 6. Lead Source-wise breakdown
      sourceWise: [
        {
          $group: {
            _id: '$source',
            total: { $sum: 1 },
            converted: {
              $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] },
            },
            lost: {
              $sum: { $cond: [{ $eq: ['$status', 'Lost'] }, 1, 0] },
            },
          },
        },
      ],
    },
  });

  const [raw = {}] = await Lead.aggregate(pipeline);

  // Format overall KPIs safely
  const summaryRaw = raw.summary?.[0] || {
    totalLeads: 0,
    convertedLeads: 0,
    lostLeads: 0,
    pendingFollowUps: 0,
  };

  const summary = {
    totalLeads: summaryRaw.totalLeads,
    convertedLeads: summaryRaw.convertedLeads,
    lostLeads: summaryRaw.lostLeads,
    activeLeads:
      summaryRaw.totalLeads - summaryRaw.convertedLeads - summaryRaw.lostLeads,
    pendingFollowUps: summaryRaw.pendingFollowUps,
    conversionPercentage: calcPercentage(
      summaryRaw.convertedLeads,
      summaryRaw.totalLeads
    ),
  };

  // Zero-fill all 6 workflow statuses in canonical order
  const statusMap = {};
  (raw.statusWise || []).forEach((item) => {
    statusMap[item._id] = item.count;
  });
  const statusWise = LEAD_STATUSES.map((status) => ({
    status,
    count: statusMap[status] || 0,
  }));

  // Format leads per day & per month
  const leadsPerDay = (raw.leadsPerDay || []).map((item) => ({
    date: item._id,
    total: item.total,
    converted: item.converted,
    lost: item.lost,
  }));

  const leadsPerMonth = (raw.leadsPerMonth || []).map((item) => ({
    month: item._id,
    total: item.total,
    converted: item.converted,
    lost: item.lost,
  }));

  // Format course-wise with conversion percentage
  const courseWise = (raw.courseWise || []).map((item) => ({
    course: item._id,
    total: item.total,
    converted: item.converted,
    lost: item.lost,
    conversionPercentage: calcPercentage(item.converted, item.total),
  }));

  // Zero-fill all 6 lead sources so charts always show every channel
  const sourceMap = {};
  (raw.sourceWise || []).forEach((item) => {
    sourceMap[item._id] = item;
  });
  const sourceWise = LEAD_SOURCES.map((source) => {
    const item = sourceMap[source] || { total: 0, converted: 0, lost: 0 };
    return {
      source,
      total: item.total,
      converted: item.converted,
      lost: item.lost,
      conversionPercentage: calcPercentage(item.converted, item.total),
    };
  });

  return {
    summary,
    statusWise,
    leadsPerDay,
    leadsPerMonth,
    courseWise,
    sourceWise,
  };
};

/**
 * Helper: Escapes a value safely for CSV (handles commas, quotes, newlines & Excel formula injection)
 */
const escapeCSVCell = (value) => {
  if (value === null || value === undefined) return '';
  let str = String(value);

  // Guard against CSV formula injection in spreadsheet apps
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  // Wrap in double quotes if cell contains comma, quote, or newline
  if (/[",\n\r]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }

  return str;
};

/**
 * @desc    Get comprehensive analytics report (daily/weekly/monthly/all/custom IST ranges)
 * @route   GET /api/reports
 * @access  Private
 */
const getAnalyticsReport = async (req, res, next) => {
  try {
    const { match, range } = buildReportMatchFilter(req.query);
    const analytics = await computeAnalyticsData(match);

    res.status(200).json({
      success: true,
      message: 'Analytics report generated successfully.',
      data: {
        timezone: 'Asia/Kolkata (IST)',
        filterApplied: {
          period: range.period,
          fromDateIST: range.fromDateIST,
          toDateIST: range.toDateIST,
          status: req.query.status || null,
          source: req.query.source || null,
          course: req.query.course || null,
        },
        ...analytics,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Export filtered leads to a downloadable CSV file
 * @route   GET /api/reports/export/csv
 * @access  Private
 */
const exportLeadsCSV = async (req, res, next) => {
  try {
    const { match } = buildReportMatchFilter(req.query);
    const leads = await Lead.find(match).sort({ createdAt: -1 }).lean();

    const headers = [
      'Lead ID',
      'Full Name',
      'Mobile',
      'Email',
      'Course / Service',
      'Lead Source',
      'Status',
      'Date Added (IST)',
      'Next Follow-up Date (IST)',
      'Remarks',
    ];

    const rows = leads.map((lead) => [
      lead.leadId,
      lead.fullName,
      lead.mobile,
      lead.email || '',
      lead.course,
      lead.source,
      lead.status,
      formatISTDateTime(lead.createdAt),
      formatISTDate(lead.nextFollowUpDate),
      lead.remarks || '',
    ]);

    const csvLines = [
      headers.map(escapeCSVCell).join(','),
      ...rows.map((row) => row.map(escapeCSVCell).join(',')),
    ];

    // Prepend UTF-8 BOM so Microsoft Excel on Windows opens UTF-8 text cleanly
    const csvContent = `\uFEFF${csvLines.join('\r\n')}`;
    const filename = `LMS-Leads-Report-${getISTDateString()}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(csvContent);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Export filtered leads & analytics summary to a styled Excel (.xlsx) workbook
 * @route   GET /api/reports/export/excel
 * @access  Private
 */
const exportLeadsExcel = async (req, res, next) => {
  try {
    const { match, range } = buildReportMatchFilter(req.query);

    const [leads, analytics] = await Promise.all([
      Lead.find(match).sort({ createdAt: -1 }).lean(),
      computeAnalyticsData(match),
    ]);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Lead Management System (LMS)';
    workbook.created = new Date();

    // --- SHEET 1: Detailed Leads Data ---
    const leadsSheet = workbook.addWorksheet('Leads Report', {
      views: [{ state: 'frozen', ySplit: 1 }], // Freeze top header row
    });

    leadsSheet.columns = [
      { header: 'Lead ID', key: 'leadId', width: 14 },
      { header: 'Full Name', key: 'fullName', width: 24 },
      { header: 'Mobile', key: 'mobile', width: 15 },
      { header: 'Email', key: 'email', width: 26 },
      { header: 'Course / Service', key: 'course', width: 22 },
      { header: 'Lead Source', key: 'source', width: 15 },
      { header: 'Status', key: 'status', width: 20 },
      { header: 'Date Added (IST)', key: 'dateAdded', width: 20 },
      { header: 'Next Follow-up (IST)', key: 'nextFollowUpDate', width: 20 },
      { header: 'Remarks', key: 'remarks', width: 38 },
    ];

    // Style Sheet 1 Header Row
    const headerRow = leadsSheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E293B' }, // Clean slate dark header
    };
    headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
    headerRow.height = 24;

    // Populate lead rows
    leads.forEach((lead) => {
      leadsSheet.addRow({
        leadId: lead.leadId,
        fullName: lead.fullName,
        mobile: lead.mobile,
        email: lead.email || '-',
        course: lead.course,
        source: lead.source,
        status: lead.status,
        dateAdded: formatISTDateTime(lead.createdAt),
        nextFollowUpDate: formatISTDate(lead.nextFollowUpDate) || '-',
        remarks: lead.remarks || '-',
      });
    });

    // Enable Excel AutoFilter across header columns
    leadsSheet.autoFilter = 'A1:J1';

    // --- SHEET 2: Analytics Summary ---
    const summarySheet = workbook.addWorksheet('Analytics Summary');
    summarySheet.columns = [
      { header: 'Metric / Category', key: 'col1', width: 28 },
      { header: 'Total / Value', key: 'col2', width: 16 },
      { header: 'Converted', key: 'col3', width: 14 },
      { header: 'Lost', key: 'col4', width: 14 },
      { header: 'Conversion %', key: 'col5', width: 16 },
    ];

    // Title block
    summarySheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    summarySheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E293B' },
    };

    summarySheet.addRow(['Report Period', range.period.toUpperCase(), '', '', '']);
    summarySheet.addRow(['Generated Date (IST)', getISTDateString(), '', '', '']);
    summarySheet.addRow(['Total Leads', analytics.summary.totalLeads, '', '', '']);
    summarySheet.addRow(['Converted Leads', analytics.summary.convertedLeads, '', '', '']);
    summarySheet.addRow(['Lost Leads', analytics.summary.lostLeads, '', '', '']);
    summarySheet.addRow(['Pending Follow-ups', analytics.summary.pendingFollowUps, '', '', '']);
    summarySheet.addRow([
      'Overall Conversion Rate',
      `${analytics.summary.conversionPercentage}%`,
      '',
      '',
      '',
    ]);

    summarySheet.addRow([]);
    const sourceHeader = summarySheet.addRow([
      'Source-Wise Breakdown',
      'Total',
      'Converted',
      'Lost',
      'Conversion %',
    ]);
    sourceHeader.font = { bold: true };
    analytics.sourceWise.forEach((s) => {
      summarySheet.addRow([
        s.source,
        s.total,
        s.converted,
        s.lost,
        `${s.conversionPercentage}%`,
      ]);
    });

    summarySheet.addRow([]);
    const courseHeader = summarySheet.addRow([
      'Course-Wise Breakdown',
      'Total',
      'Converted',
      'Lost',
      'Conversion %',
    ]);
    courseHeader.font = { bold: true };
    analytics.courseWise.forEach((c) => {
      summarySheet.addRow([
        c.course,
        c.total,
        c.converted,
        c.lost,
        `${c.conversionPercentage}%`,
      ]);
    });

    const filename = `LMS-Leads-Report-${getISTDateString()}.xlsx`;

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAnalyticsReport,
  exportLeadsCSV,
  exportLeadsExcel,
};