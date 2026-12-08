const Lead = require('../models/Lead');
const Interaction = require('../models/Interaction');
const { getISTTodayRange, parseFollowUpDate } = require('../utils/dateHelper');

// Only active (non-closed) leads with a scheduled follow-up date appear in queues
const ACTIVE_STATUS_FILTER = { $nin: ['Converted', 'Lost'] };

/**
 * @desc    Get all follow-ups grouped into Overdue, Today, and Upcoming (IST-aware)
 * @route   GET /api/followups
 * @access  Private
 */
const getAllFollowUps = async (req, res, next) => {
  try {
    const { todayIST, startOfToday, endOfToday } = getISTTodayRange();

    // Run all 3 database queries concurrently for maximum speed
    const [overdue, today, upcoming] = await Promise.all([
      // Overdue: scheduled before today 00:00 IST (oldest missed follow-ups first)
      Lead.find({
        status: ACTIVE_STATUS_FILTER,
        nextFollowUpDate: { $ne: null, $lt: startOfToday },
      }).sort({ nextFollowUpDate: 1 }),

      // Today: scheduled between 00:00 IST and 23:59:59.999 IST today
      Lead.find({
        status: ACTIVE_STATUS_FILTER,
        nextFollowUpDate: { $gte: startOfToday, $lte: endOfToday },
      }).sort({ nextFollowUpDate: 1, createdAt: -1 }),

      // Upcoming: scheduled after today 23:59:59.999 IST (soonest first)
      Lead.find({
        status: ACTIVE_STATUS_FILTER,
        nextFollowUpDate: { $gt: endOfToday },
      }).sort({ nextFollowUpDate: 1 }),
    ]);

    res.status(200).json({
      success: true,
      message: 'Follow-up lists fetched successfully.',
      data: {
        timezone: 'Asia/Kolkata (IST)',
        todayDateIST: todayIST,
        counts: {
          overdue: overdue.length,
          today: today.length,
          upcoming: upcoming.length,
          totalPending: overdue.length + today.length + upcoming.length,
        },
        overdue,
        today,
        upcoming,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get Today's follow-ups only (IST)
 * @route   GET /api/followups/today
 * @access  Private
 */
const getTodayFollowUps = async (req, res, next) => {
  try {
    const { todayIST, startOfToday, endOfToday } = getISTTodayRange();

    const leads = await Lead.find({
      status: ACTIVE_STATUS_FILTER,
      nextFollowUpDate: { $gte: startOfToday, $lte: endOfToday },
    }).sort({ nextFollowUpDate: 1, createdAt: -1 });

    res.status(200).json({
      success: true,
      message: "Today's follow-ups fetched successfully.",
      data: {
        todayDateIST: todayIST,
        count: leads.length,
        leads,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get Overdue follow-ups only (IST)
 * @route   GET /api/followups/overdue
 * @access  Private
 */
const getOverdueFollowUps = async (req, res, next) => {
  try {
    const { todayIST, startOfToday } = getISTTodayRange();

    const leads = await Lead.find({
      status: ACTIVE_STATUS_FILTER,
      nextFollowUpDate: { $ne: null, $lt: startOfToday },
    }).sort({ nextFollowUpDate: 1 });

    res.status(200).json({
      success: true,
      message: 'Overdue follow-ups fetched successfully.',
      data: {
        todayDateIST: todayIST,
        count: leads.length,
        leads,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get Upcoming follow-ups only (IST)
 * @route   GET /api/followups/upcoming
 * @access  Private
 */
const getUpcomingFollowUps = async (req, res, next) => {
  try {
    const { todayIST, endOfToday } = getISTTodayRange();

    const leads = await Lead.find({
      status: ACTIVE_STATUS_FILTER,
      nextFollowUpDate: { $gt: endOfToday },
    }).sort({ nextFollowUpDate: 1 });

    res.status(200).json({
      success: true,
      message: 'Upcoming follow-ups fetched successfully.',
      data: {
        todayDateIST: todayIST,
        count: leads.length,
        leads,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Schedule or reschedule a lead's next follow-up date
 * @route   PATCH /api/followups/:leadId/reschedule
 * @access  Private
 */
const rescheduleFollowUp = async (req, res, next) => {
  try {
    const { leadId } = req.params;
    const { nextFollowUpDate, remarks, status } = req.body;

    const lead = await Lead.findById(leadId);
    if (!lead) {
      return res.status(404).json({
        success: false,
        message: 'Lead not found.',
        data: null,
      });
    }

    // Prevent scheduling follow-ups on closed leads unless status is explicitly changed
    if (
      (lead.status === 'Converted' || lead.status === 'Lost') &&
      (!status || status === 'Converted' || status === 'Lost')
    ) {
      return res.status(400).json({
        success: false,
        message: `Cannot schedule a follow-up for a "${lead.status}" lead. Update its status first.`,
        data: null,
      });
    }

    lead.nextFollowUpDate = parseFollowUpDate(nextFollowUpDate);

    // Move "New" leads to "Follow-up Scheduled" automatically unless another status was sent
    if (status) {
      lead.status = status;
    } else if (lead.status === 'New') {
      lead.status = 'Follow-up Scheduled';
    }

    if (remarks !== undefined) {
      lead.remarks = remarks.trim();
    }

    const updatedLead = await lead.save();

    res.status(200).json({
      success: true,
      message: `Follow-up for ${updatedLead.leadId} rescheduled successfully.`,
      data: { lead: updatedLead },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Mark a follow-up as completed, log communication details to append-only history,
 *          and either schedule the next follow-up date or clear it from pending queues.
 * @route   POST /api/followups/:leadId/complete
 * @access  Private
 */
const completeFollowUp = async (req, res, next) => {
  try {
    const { leadId } = req.params;
    const { method, summary, response, statusAfter, nextFollowUpDate } =
      req.body;

    const lead = await Lead.findById(leadId);
    if (!lead) {
      return res.status(404).json({
        success: false,
        message: 'Lead not found.',
        data: null,
      });
    }

    // Default status if operator didn't change it: advance "New" to "Contacted"
    const resolvedStatus =
      statusAfter || (lead.status === 'New' ? 'Contacted' : lead.status);

    const isClosedStatus =
      resolvedStatus === 'Converted' || resolvedStatus === 'Lost';

    // If no new follow-up date is given (or lead is Converted/Lost), set to null
    // so this lead is cleared from Today/Overdue pending queues
    const resolvedNextFollowUp = isClosedStatus
      ? null
      : parseFollowUpDate(nextFollowUpDate);

    // 1. Append the completed follow-up record to Interaction history
    const interaction = await Interaction.create({
      lead: lead._id,
      interactionDate: new Date(),
      method: method || 'Call',
      summary: summary.trim(),
      response: response ? response.trim() : '',
      statusAfter: resolvedStatus,
      nextFollowUpDate: resolvedNextFollowUp,
    });

    // 2. Sync parent Lead document
    lead.status = resolvedStatus;
    lead.nextFollowUpDate = resolvedNextFollowUp;
    const updatedLead = await lead.save();

    res.status(200).json({
      success: true,
      message: resolvedNextFollowUp
        ? `Follow-up completed for ${updatedLead.leadId} and next follow-up scheduled.`
        : `Follow-up marked completed for ${updatedLead.leadId}.`,
      data: {
        interaction,
        lead: updatedLead,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllFollowUps,
  getTodayFollowUps,
  getOverdueFollowUps,
  getUpcomingFollowUps,
  rescheduleFollowUp,
  completeFollowUp,
};