const Lead = require('../models/Lead');
const { getISTTodayRange } = require('../utils/dateHelper');
const { LEAD_STATUSES } = require('../utils/constants');

/**
 * @desc    Get complete dashboard summary (KPI cards, status chart data, and preview lists)
 *          using a single MongoDB $facet aggregation pipeline (IST-aware)
 * @route   GET /api/dashboard
 * @access  Private
 */
const getDashboardSummary = async (req, res, next) => {
  try {
    const { todayIST, startOfToday, endOfToday } = getISTTodayRange();

    // Optional ?limit=5 query param (capped between 1 and 20) for preview lists
    const listLimit = Math.min(20, Math.max(1, parseInt(req.query.limit, 10) || 5));

    // Only project fields the Dashboard UI actually displays (keeps payload light)
    const leadPreviewProjection = {
      _id: 1,
      leadId: 1,
      fullName: 1,
      mobile: 1,
      course: 1,
      source: 1,
      status: 1,
      nextFollowUpDate: 1,
      createdAt: 1,
    };

    const activeLeadMatch = {
      status: { $nin: ['Converted', 'Lost'] },
    };

    // Single MongoDB Aggregation Pipeline using $facet for parallel computation
    const aggregationResult = await Lead.aggregate([
      {
        $facet: {
          // 1. Total lead count
          total: [{ $count: 'count' }],

          // 2. Count of leads grouped by status
          statusCounts: [
            {
              $group: {
                _id: '$status',
                count: { $sum: 1 },
              },
            },
          ],

          // 3. IST Follow-up counters (only for active leads with a follow-up date)
          followUpStats: [
            {
              $match: {
                ...activeLeadMatch,
                nextFollowUpDate: { $ne: null },
              },
            },
            {
              $group: {
                _id: null,
                pending: { $sum: 1 },
                overdue: {
                  $sum: {
                    $cond: [{ $lt: ['$nextFollowUpDate', startOfToday] }, 1, 0],
                  },
                },
                today: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $gte: ['$nextFollowUpDate', startOfToday] },
                          { $lte: ['$nextFollowUpDate', endOfToday] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
                upcoming: {
                  $sum: {
                    $cond: [{ $gt: ['$nextFollowUpDate', endOfToday] }, 1, 0],
                  },
                },
              },
            },
          ],

          // 4. Recently added leads (newest first)
          recentLeads: [
            { $sort: { createdAt: -1, _id: -1 } },
            { $limit: listLimit },
            { $project: leadPreviewProjection },
          ],

          // 5. Overdue follow-ups (oldest missed dates first)
          overdueFollowUps: [
            {
              $match: {
                ...activeLeadMatch,
                nextFollowUpDate: { $ne: null, $lt: startOfToday },
              },
            },
            { $sort: { nextFollowUpDate: 1 } },
            { $limit: listLimit },
            { $project: leadPreviewProjection },
          ],

          // 6. Today's follow-ups (IST)
          todayFollowUps: [
            {
              $match: {
                ...activeLeadMatch,
                nextFollowUpDate: { $gte: startOfToday, $lte: endOfToday },
              },
            },
            { $sort: { nextFollowUpDate: 1, createdAt: -1 } },
            { $limit: listLimit },
            { $project: leadPreviewProjection },
          ],

          // 7. Upcoming follow-ups (soonest first)
          upcomingFollowUps: [
            {
              $match: {
                ...activeLeadMatch,
                nextFollowUpDate: { $gt: endOfToday },
              },
            },
            { $sort: { nextFollowUpDate: 1 } },
            { $limit: listLimit },
            { $project: leadPreviewProjection },
          ],
        },
      },
    ]);

    const facetData = aggregationResult[0] || {};

    // Safely extract total count
    const totalLeads = facetData.total?.[0]?.count || 0;

    // Build a lookup map from statusCounts: { New: 2, Interested: 4, ... }
    const statusMap = {};
    (facetData.statusCounts || []).forEach((item) => {
      statusMap[item._id] = item.count;
    });

    // Ensure all 6 workflow statuses appear in exact order for charts (0 if none exist)
    const statusOverview = LEAD_STATUSES.map((status) => ({
      status,
      count: statusMap[status] || 0,
    }));

    // Safely extract follow-up counters
    const followUpStats = facetData.followUpStats?.[0] || {
      pending: 0,
      overdue: 0,
      today: 0,
      upcoming: 0,
    };

    const convertedLeads = statusMap['Converted'] || 0;
    const conversionRate =
      totalLeads > 0 ? Number(((convertedLeads / totalLeads) * 100).toFixed(1)) : 0;

    res.status(200).json({
      success: true,
      message: 'Dashboard summary fetched successfully.',
      data: {
        timezone: 'Asia/Kolkata (IST)',
        todayDateIST: todayIST,
        cards: {
          totalLeads,
          newLeads: statusMap['New'] || 0,
          contactedLeads: statusMap['Contacted'] || 0,
          interestedLeads: statusMap['Interested'] || 0,
          followUpScheduledLeads: statusMap['Follow-up Scheduled'] || 0,
          followUpsPending: followUpStats.pending,
          todaysFollowUps: followUpStats.today,
          overdueFollowUps: followUpStats.overdue,
          upcomingFollowUps: followUpStats.upcoming,
          convertedLeads,
          lostLeads: statusMap['Lost'] || 0,
          conversionRate,
        },
        statusOverview,
        recentLeads: facetData.recentLeads || [],
        overdueFollowUps: facetData.overdueFollowUps || [],
        todayFollowUps: facetData.todayFollowUps || [],
        upcomingFollowUps: facetData.upcomingFollowUps || [],
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboardSummary,
};